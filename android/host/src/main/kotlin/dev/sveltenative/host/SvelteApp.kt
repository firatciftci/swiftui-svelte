package dev.sveltenative.host

import android.content.Context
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
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.Closeable
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

public class SvelteApp(
    context: Context,
    private val bytecode: ByteArray,
) : Closeable, NativeHost {
    private val appContext = context.applicationContext
    private val storage = appContext.getSharedPreferences(STORAGE_NAME, Context.MODE_PRIVATE)
    private val engine: ScheduledExecutorService = Executors.newSingleThreadScheduledExecutor { task ->
        Thread(task, "svelte-native-js").apply { isDaemon = true }
    }
    private val main = Handler(Looper.getMainLooper())
    private val reader = BridgeReader()
    private var handle = 0L
    @Volatile private var environment = "{}"

    internal val store = NodeStore()
    internal var failure by mutableStateOf<String?>(null)
        private set

    public fun start() {
        engine.execute {
            handle = NativeRuntime.create(this)
            report(NativeRuntime.evaluate(handle, bytecode))
            report(call("__svelteMount", JsonPrimitive(MOUNT), JsonPrimitive(DEFAULT_COMPONENT), JsonPrimitive(EMPTY_PROPS)))
            report(call("__svelteAppEvent", JsonPrimitive("launch"), JsonNull))
        }
    }

    public fun setEnvironment(json: String) {
        environment = json
        engine.execute {
            report(call("__svelteEnvironment", JsonPrimitive(json)))
        }
    }

    internal fun dispatch(id: Int, type: String, payload: JsonElement = JsonNull) {
        engine.execute {
            report(call("__svelteDispatch", JsonPrimitive(id), JsonPrimitive(type), payload))
        }
    }

    internal fun answerMeasure(request: Int, rect: String) {
        engine.execute {
            report(call("__svelteReply", JsonPrimitive(request), jsonOrNull(rect)))
        }
    }

    override fun close() {
        engine.execute {
            if (handle != 0L) NativeRuntime.destroy(handle)
            handle = 0L
        }
        engine.shutdown()
    }

    override fun onCommit(json: ByteArray, animation: ByteArray?, hasCompletion: Boolean, completion: Int) {
        val text = String(json, Charsets.UTF_8)
        val ops = try {
            reader.read(text)
        } catch (error: BridgeException) {
            Log.e(TAG, "Dropped a malformed batch: ${error.message}")
            return
        }
        main.post {
            try {
                store.apply(ops)
            } catch (error: ProtocolMismatchException) {
                failure = error.message
            } catch (error: BridgeException) {
                Log.e(TAG, "Could not apply a batch: ${error.message}")
            }
            if (hasCompletion) engine.execute { report(call("__svelteAnimationEnd", JsonPrimitive(completion))) }
        }
    }

    override fun onInvoke(id: Int, method: ByteArray, json: ByteArray) {
        val name = String(method, Charsets.UTF_8)
        val options = String(json, Charsets.UTF_8)
        main.post { invoke(id, name, options) }
    }

    override fun onAction(mountId: Int, name: ByteArray, json: ByteArray) {
        Log.w(TAG, "Native actions are not implemented yet: ${String(name, Charsets.UTF_8)}")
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
        main.post {
            Choreographer.getInstance().postFrameCallback {
                engine.execute {
                    val time = NativeRuntime.now(handle)
                    report(call("__svelteFrame", JsonPrimitive(time)))
                }
            }
        }
    }

    override fun onReportError(message: ByteArray) {
        Log.e(TAG, String(message, Charsets.UTF_8))
    }

    override fun onEnvironment(): ByteArray = environment.toByteArray(Charsets.UTF_8)

    override fun onStorageLoad(): ByteArray =
        (storage.getString(STORAGE_KEY, null) ?: "{}").toByteArray(Charsets.UTF_8)

    override fun onStorageSave(json: ByteArray) {
        storage.edit().putString(STORAGE_KEY, String(json, Charsets.UTF_8)).apply()
    }

    override fun onSchedule(id: Int, delayMs: Double) {
        engine.schedule({ report(NativeRuntime.fireTimer(handle, id)) }, delayMs.toLong(), TimeUnit.MILLISECONDS)
    }

    private fun invoke(id: Int, method: String, options: String) {
        when (method) {
            "measure" -> {
                val request = Json.parseToJsonElement(options).jsonObject["request"]?.jsonPrimitive?.intOrNull ?: return
                answerMeasure(request, "null")
            }
            "colorScheme", "settled", "focus", "blur", "announce", "scrollTo", "scrollIntoView" -> Unit
            else -> Log.w(TAG, "Invocation $method on $id is not implemented yet.")
        }
    }

    private fun call(name: String, vararg arguments: JsonElement): ByteArray? =
        NativeRuntime.call(handle, name.toByteArray(Charsets.UTF_8), JsonArray(arguments.toList()).toString().toByteArray(Charsets.UTF_8))

    private fun report(error: ByteArray?) {
        if (error != null) Log.e(TAG, String(error, Charsets.UTF_8))
    }

    private fun jsonOrNull(text: String): JsonElement = if (text == "null") JsonNull else JsonPrimitive(text)

    private companion object {
        const val TAG = "SvelteNative"
        const val MOUNT = 1
        const val DEFAULT_COMPONENT = "default"
        const val EMPTY_PROPS = "{\"props\":{},\"actions\":[]}"
        const val STORAGE_NAME = "dev.sveltenative.storage"
        const val STORAGE_KEY = "localStorage"
    }
}
