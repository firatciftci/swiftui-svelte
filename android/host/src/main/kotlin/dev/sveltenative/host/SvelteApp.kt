package dev.sveltenative.host

import android.content.Context
import android.content.pm.ApplicationInfo
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Choreographer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import java.io.Closeable
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ScheduledThreadPoolExecutor
import java.util.concurrent.TimeUnit

public class SvelteApp(
    context: Context,
    private val bytecode: ByteArray,
) : Closeable, NativeHost {
    private val storage = context.applicationContext.getSharedPreferences(STORAGE_NAME, Context.MODE_PRIVATE)
    private val isDebuggable = context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
    private val engine = ScheduledThreadPoolExecutor(1) { task ->
        Thread(task, "svelte-native-js").apply { isDaemon = true }
    }.apply {
        executeExistingDelayedTasksAfterShutdownPolicy = false
        continueExistingPeriodicTasksAfterShutdownPolicy = false
    }
    private val main = Handler(Looper.getMainLooper())
    private val unknownMethods = HashSet<String>()
    private var handle = 0L
    private var bundle: JsonElement = JsonNull
    private var isFrameRequested = false
    private var isRecovering = false
    private var isStopped = false
    private var batches = 0L
    private var batchBytes = 0L

    @Volatile private var generation = 0

    @Volatile private var isClosed = false

    @Volatile private var environment = "{}"

    internal var renderer by mutableStateOf(Renderer())
        private set
    internal var failure by mutableStateOf<String?>(null)
        private set
    internal var lastError by mutableStateOf<String?>(null)
        private set

    public fun start() {
        val current = generation
        onEngine(current) { boot(current) }
    }

    public fun setEnvironment(json: String) {
        environment = json
        call("__svelteEnvironment", JsonPrimitive(json))
    }

    public fun counters(): String {
        val native = engine.submit<String> { String(NativeRuntime.counters(handle), Charsets.UTF_8) }.get(COUNTER_TIMEOUT_S, TimeUnit.SECONDS)
        val values = Json.parseToJsonElement(native).jsonObject.toMutableMap()
        values["batches"] = JsonPrimitive(batches)
        values["batchBytes"] = JsonPrimitive(batchBytes)
        values["nodes"] = JsonPrimitive(renderer.store.size)
        return JsonObject(values).toString()
    }

    internal fun dispatch(node: Node, type: String, payload: JsonElement = JsonNull) {
        call("__svelteDispatch", JsonPrimitive(node.id), JsonPrimitive(type), payload)
    }

    internal fun edit(node: Node, name: String, value: JsonElement, event: String) {
        if (node.attributes[name] == value) return
        node.attributes[name] = value
        dispatch(node, event, value)
    }

    internal fun unsupported(element: String) {
        warnOnce("element:$element", "The Android host doesn't render <$element> yet.")
    }

    override fun close() {
        isClosed = true
        generation++
        main.removeCallbacksAndMessages(null)
        try {
            engine.execute { destroyEngine() }
        } catch (_: RejectedExecutionException) {
            return
        }
        engine.shutdown()
    }

    override fun onCommit(json: ByteArray, animation: ByteArray?, hasCompletion: Boolean, completion: Int) {
        val current = generation
        val text = String(json, Charsets.UTF_8)
        onMain(current) {
            apply(current, text)
            if (hasCompletion) call("__svelteAnimationEnd", JsonPrimitive(completion))
        }
    }

    override fun onInvoke(id: Int, method: ByteArray, json: ByteArray) {
        val current = generation
        val name = String(method, Charsets.UTF_8)
        val options = String(json, Charsets.UTF_8)
        onMain(current) { invoke(id, name, options) }
    }

    override fun onAction(mountId: Int, name: ByteArray, json: ByteArray) {
        warnOnce("action:${String(name, Charsets.UTF_8)}", "Native actions are not implemented on Android yet.")
    }

    override fun onLog(level: ByteArray, message: ByteArray) {
        val text = String(message, Charsets.UTF_8)
        when (String(level, Charsets.UTF_8)) {
            "error" -> Log.e(TAG, text)
            "warn" -> Log.w(TAG, text)
            "debug" -> Log.d(TAG, text)
            else -> Log.i(TAG, text)
        }
    }

    override fun onRequestFrame() {
        val current = generation
        onMain(current) {
            if (isFrameRequested) return@onMain
            isFrameRequested = true
            Choreographer.getInstance().postFrameCallback {
                isFrameRequested = false
                onEngine(current) {
                    if (handle != 0L) report(NativeRuntime.call(handle, FRAME, arguments(JsonPrimitive(NativeRuntime.now(handle)))))
                }
            }
        }
    }

    override fun onReportError(message: ByteArray) {
        report(message)
    }

    override fun onEnvironment(): ByteArray = environment.toByteArray(Charsets.UTF_8)

    override fun onStorageLoad(): ByteArray =
        (storage.getString(STORAGE_KEY, null) ?: "{}").toByteArray(Charsets.UTF_8)

    override fun onStorageSave(json: ByteArray) {
        storage.edit().putString(STORAGE_KEY, String(json, Charsets.UTF_8)).apply()
    }

    override fun onSchedule(id: Int, delayMs: Double) {
        val current = generation
        try {
            engine.schedule(
                { if (current == generation && handle != 0L) report(NativeRuntime.fireTimer(handle, id)) },
                (delayMs * MICROSECONDS_PER_MS).toLong(),
                TimeUnit.MICROSECONDS,
            )
        } catch (_: RejectedExecutionException) {
            return
        }
    }

    private fun boot(current: Int) {
        handle = NativeRuntime.create(this)
        val loadError = NativeRuntime.evaluate(handle, bytecode)
        if (loadError != null) {
            stop(current, "The bundle failed to load.\n\n${String(loadError, Charsets.UTF_8)}")
            return
        }
        bundle = runCatching { Json.parseToJsonElement(String(NativeRuntime.bundle(handle), Charsets.UTF_8)) }.getOrDefault(JsonNull)
        val description = describeVersions(bundle)
        main.postDelayed({
            if (current == generation && failure == null && renderer.store.roots[MOUNT] == null) {
                stop(current, "No root arrived within two seconds of loading the bundle.\n\n$description")
            }
        }, MOUNT_TIMEOUT_MS)
        val mountError = NativeRuntime.mount(handle, arguments(JsonPrimitive(MOUNT), JsonPrimitive(DEFAULT_COMPONENT), Json.parseToJsonElement(EMPTY_PROPS)))
        if (mountError != null) {
            stop(current, "The app failed to mount.\n\n${String(mountError, Charsets.UTF_8)}\n\n$description")
            return
        }
        report(NativeRuntime.call(handle, APP_EVENT, arguments(JsonPrimitive("launch"), JsonNull)))
    }

    private fun apply(current: Int, json: String) {
        if (isStopped) return
        batches++
        batchBytes += json.length
        try {
            renderer.commit(json)
            isRecovering = false
            if (failure != null && renderer.store.roots[MOUNT] != null) failure = null
        } catch (error: ProtocolMismatchException) {
            failure = "${error.message}\n\n${describeVersions(bundle)}"
            Log.e(TAG, failure.orEmpty())
        } catch (error: BridgeException) {
            Log.e(TAG, "Rejected a malformed batch: ${error.message}")
            if (isRecovering) {
                stop(current, "The app sent a malformed batch again after a remount, so it was stopped.\n\n${error.message}")
            } else {
                isRecovering = true
                remount()
            }
        }
    }

    private fun remount() {
        val next = ++generation
        isFrameRequested = false
        renderer = Renderer()
        onEngine(next) {
            destroyEngine()
            boot(next)
        }
    }

    private fun stop(current: Int, message: String) {
        Log.e(TAG, message)
        onMain(current) {
            isStopped = true
            failure = message
            generation++
            onEngine(generation) { destroyEngine() }
        }
    }

    private fun invoke(id: Int, method: String, options: String) {
        when (method) {
            "measure" -> {
                val request = runCatching { Json.parseToJsonElement(options).jsonObject["request"]?.jsonPrimitive?.intOrNull }.getOrNull() ?: return
                call("__svelteReply", JsonPrimitive(request), JsonNull)
            }
            "settled" -> Unit
            else -> warnOnce(method, "The invocation $method on $id is not implemented on Android yet.")
        }
    }

    private fun warnOnce(key: String, message: String) {
        if (unknownMethods.add(key)) Log.w(TAG, message)
    }

    private fun call(name: String, vararg values: JsonElement) {
        val current = generation
        onEngine(current) {
            if (handle != 0L) report(NativeRuntime.call(handle, name.toByteArray(Charsets.UTF_8), arguments(*values)))
        }
    }

    private fun onEngine(current: Int, task: () -> Unit) {
        if (isClosed) return
        try {
            engine.execute {
                if (current == generation && !isClosed) task()
            }
        } catch (_: RejectedExecutionException) {
            return
        }
    }

    private fun onMain(current: Int, task: () -> Unit) {
        main.post { if (current == generation && !isClosed) task() }
    }

    private fun destroyEngine() {
        if (handle != 0L) NativeRuntime.destroy(handle)
        handle = 0L
    }

    private fun report(error: ByteArray?) {
        if (error == null) return
        val message = String(error, Charsets.UTF_8)
        Log.e(TAG, message)
        if (isDebuggable) main.post { lastError = message }
    }

    private fun describeVersions(bundle: JsonElement): String {
        val fields = bundle as? JsonObject
        val release = (fields?.get("version") as? JsonPrimitive)?.content ?: "0.2.0 or earlier"
        val protocol = (fields?.get("protocol") as? JsonPrimitive)?.longOrNull?.toString() ?: "unknown"
        return "Bundle: Svelte Native $release, protocol $protocol. Host: Svelte Native ${BuildConfig.VERSION} for Android, protocol $PROTOCOL."
    }

    private fun arguments(vararg values: JsonElement): ByteArray = JsonArray(values.toList()).toString().toByteArray(Charsets.UTF_8)

    private companion object {
        const val TAG = "SvelteNative"
        const val MOUNT = 1
        const val DEFAULT_COMPONENT = "default"
        const val EMPTY_PROPS = "{\"props\":{},\"actions\":[]}"
        const val STORAGE_NAME = "dev.sveltenative.storage"
        const val STORAGE_KEY = "localStorage"
        const val MOUNT_TIMEOUT_MS = 2_000L
        const val COUNTER_TIMEOUT_S = 10L
        const val MICROSECONDS_PER_MS = 1_000.0
        val FRAME = "__svelteFrame".toByteArray(Charsets.UTF_8)
        val APP_EVENT = "__svelteAppEvent".toByteArray(Charsets.UTF_8)
    }
}
