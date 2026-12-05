import Foundation
import JavaScriptCore
import Synchronization

nonisolated enum ScriptArgument: Sendable {
    case json(JSONValue)
    case date(Date)
    case buffers(Array<Data>)
    case files(Array<NativeFileInfo>)

    func bridged(in context: JSContext) -> Any {
        switch self {
        case let .json(value): value.object
        case let .date(date): date
        case let .buffers(buffers): buffers.map { context.bytes($0) }
        case let .files(files):
            files.compactMap { file in
                context.objectForKeyedSubscript("__svelteNativeFile")?.call(withArguments: [file.json.object])
            }
        }
    }
}

nonisolated struct NativeRequest: Sendable {
    let id: Int
    let module: String
    let method: String
    let json: String
    let buffers: Array<Data>
}

actor ScriptEngine {
    nonisolated let origin = ContinuousClock.now
    enum Message: Sendable {
        case commit(String, String?, Int?)
        case action(Int, String, String)
        case invoke(Int, String, String)
        case nativeCall(NativeRequest)
        case cancelCall(Int)
        case pullStream(Int)
        case releaseHandle(Int)
        case error(ScriptError)
        case recovered
        case loaded(BundleIdentity?)
        case failedToLoad(ScriptError)
        case requestFrame
        case watchFrames(Double)
    }

    struct ScheduledTimer {
        let timer: Foundation.Timer
        let callback: JSValue
        let arguments: Array<JSValue>
        let repeats: Bool
        let nesting: Int
    }

    nonisolated let thread = JavaScriptThread(name: "SvelteNative.JavaScript")
    nonisolated let stats = Mutex(Stats())
    nonisolated let measuredFrames = Mutex<[Int: CGRect]>([:])
    private struct Outbox {
        var messages: Array<(generation: Int, message: Message)> = []
        var generation = 0
        var isScheduled = false
    }

    private nonisolated let outbox = Mutex(Outbox())
    private nonisolated let deliver = Mutex<(@Sendable () -> Void)?>(nil)
    private(set) var context: JSContext?
    private(set) var timers: [Int: ScheduledTimer] = [:]
    private var timerNesting = 0
    private nonisolated let modulesByURL = Mutex<[String: String]>([:])
    private var nextTimerID = 1
    private var environment = "{}"
    private let modules: String
    let network: NetworkClient
    let crypto: WebCrypto
    nonisolated let fetchFlow = FetchFlow()
    let storage: LocalStorage
    let indexedDB: IndexedDBStore
    private nonisolated let diagnostics: Diagnostics
    private nonisolated let isReportingException = Atomic(false)

    nonisolated var unownedExecutor: UnownedSerialExecutor { thread.asUnownedSerialExecutor() }

    init(storage: sending LocalStorage, diagnostics: Diagnostics = Diagnostics(), modules: String = "{}") {
        indexedDB = IndexedDBStore(name: storage.name, group: storage.group)
        self.storage = storage
        self.diagnostics = diagnostics
        self.modules = modules
        network = NetworkClient(flow: fetchFlow)
        let crypto = WebCrypto()
        self.crypto = crypto
        network.engine = self
        crypto.engine = self
        Self.live.withLock { $0[ObjectIdentifier(self)] = LiveEngine(engine: self, name: storage.name, group: storage.group) }
    }

    deinit {
        Self.live.withLock { _ = $0.removeValue(forKey: ObjectIdentifier(self)) }
        thread.stop()
    }

    nonisolated func onMessages(_ deliver: @escaping @Sendable () -> Void) {
        self.deliver.withLock { $0 = deliver }
    }

    nonisolated func sync<T: Sendable>(_ body: @Sendable (isolated ScriptEngine) -> T) -> T {
        thread.performAndWait { assumeIsolated(body) }
    }

    nonisolated func async(_ body: @escaping @Sendable (isolated ScriptEngine) -> Void) {
        thread.perform { self.assumeIsolated(body) }
    }

    nonisolated func takeMessages() -> Array<(generation: Int, message: Message)> {
        outbox.withLock { box in
            box.isScheduled = false
            defer { box.messages = [] }
            return box.messages
        }
    }

    private nonisolated func post(_ message: Message) {
        let shouldSchedule = outbox.withLock { box in
            box.messages.append((box.generation, message))
            defer { box.isScheduled = true }
            return !box.isScheduled
        }
        if shouldSchedule { deliver.withLock { $0 }?() }
    }

    func load(
        _ source: URL, downloaded: Result<BundleLoader.Bundle, BundleLoader.Failure>? = nil, environment: String,
        mounts: Array<Array<ScriptArgument>>, generation: Int
    ) {
        stop()
        outbox.withLock { $0.generation = generation }
        switch downloaded ?? Diagnostics.signposter.withIntervalSignpost("Load bundle", around: { BundleLoader.load(source) }) {
        case let .success(bundle):
            post(.loaded(evaluate(bundle, source: source, environment: environment, mounts: mounts)))
        case let .failure(failure):
            post(.failedToLoad(ScriptError(kind: .load, message: failure.message, frames: [])))
        }
    }

    private func evaluate(
        _ bundle: BundleLoader.Bundle, source: URL, environment: String, mounts: Array<Array<ScriptArgument>>
    ) -> BundleIdentity? {
        self.environment = environment
        network.origin = NetworkClient.origin(of: source)
        let map = bundle.map.flatMap { try? SourceMap(json: $0) }
        guard let context = JSContext() else {
            post(.error(ScriptError(message: "Couldn't create a JavaScript context.", frames: [])))
            return nil
        }
        #if DEBUG
            context.isInspectable = true
        #endif
        context.name = "Svelte"
        modulesByURL.withLock { $0 = [:] }
        let maps = ScriptError.maps(bundle: source, map: map) { [weak self] file in
            self?.modulesByURL.withLock { $0[file] }.flatMap(SourceMap.init(inlinedIn:))
        }
        context.exceptionHandler = { [weak self] context, exception in
            guard let self, let exception else { return }
            let report = context?.objectForKeyedSubscript("reportError")
            guard report?.isObject == true,
                isReportingException.compareExchange(expected: false, desired: true, ordering: .relaxed).exchanged
            else {
                post(.error(ScriptError(exception: exception, maps: maps)))
                return
            }
            report?.call(withArguments: [exception])
            isReportingException.store(false, ordering: .relaxed)
        }
        install(into: context, maps: maps)
        installErrorReporting(into: context, maps: maps)
        self.context = context
        Diagnostics.signposter.withIntervalSignpost("Evaluate bundle") {
            _ = context.evaluateScript(bundle.script, withSourceURL: source)
        }
        let identity = BundleIdentity(context.objectForKeyedSubscript("__svelteBundle"))
        for mount in mounts { call("__svelteMount", mount) }
        return identity
    }

    func stop() {
        for scheduled in timers.values { scheduled.timer.invalidate() }
        timers = [:]
        network.reset()
        crypto.reset()
        context = nil
        outbox.withLock { $0.messages = [] }
    }

    func collectGarbage() {
        if let context { GarbageCollector.collect(context.jsGlobalContextRef) }
    }

    @discardableResult func call(_ function: String, _ arguments: Array<ScriptArgument>) -> Bool {
        guard let context, let callee = context.objectForKeyedSubscript(function), !callee.isUndefined else { return false }
        let interval = Diagnostics.signposter.beginInterval("Call", "\(function, privacy: .public)")
        let result = callee.call(withArguments: arguments.map { $0.bridged(in: context) })
        Diagnostics.signposter.endInterval("Call", interval)
        return result?.isBoolean == true && result?.toBool() == true
    }

    func string(_ function: String, _ arguments: Array<ScriptArgument>) -> String? {
        guard let context, let callee = context.objectForKeyedSubscript(function), !callee.isUndefined else { return nil }
        let result = callee.call(withArguments: arguments.map { $0.bridged(in: context) })
        return result?.isString == true ? result?.toString() : nil
    }

    private func install(into context: JSContext, maps: @escaping ScriptError.SourceMaps) {
        let commit: @convention(block) (JSValue, JSValue, JSValue) -> Void = { [weak self] json, animation, completion in
            self?.post(
                .commit(
                    json.utf8String ?? "", animation.isString ? animation.toString() : nil,
                    completion.isNumber ? Int(completion.toInt32()) : nil))
        }
        let log: @convention(block) (String, String) -> Void = { level, message in
            Diagnostics.log(ScriptError.symbolicate(message, maps: maps), level: level)
        }
        let evaluate: @convention(block) (String, String) -> JSValue? = { [weak self, weak context] code, url in
            self?.modulesByURL.withLock { $0[url] = code }
            return context?.evaluateScript(code, withSourceURL: URL(string: url))
        }
        let diagnostics = diagnostics
        let diagnostic: @convention(block) (String) -> Void = { diagnostics.report(json: $0) }
        let origin = origin
        let now: @convention(block) () -> Double = { (ContinuousClock.now - origin).milliseconds }
        let action: @convention(block) (Int, String, String) -> Void = { [weak self] mount, name, json in
            self?.post(.action(mount, name, json))
        }
        let invoke: @convention(block) (Int, String, String) -> Void = { [weak self] id, method, json in
            self?.post(.invoke(id, method, json))
        }
        typealias NativeCallBlock = @convention(block) (Int, String, String, String, JSValue) -> Void
        let nativeCall: NativeCallBlock = { [weak self] id, module, method, json, buffers in
            let count = buffers.isArray ? Int(buffers.forProperty("length")?.toInt32() ?? 0) : 0
            let data = (0..<count).map { buffers.atIndex($0)?.bytes ?? Data() }
            self?.post(.nativeCall(NativeRequest(id: id, module: module, method: method, json: json, buffers: data)))
        }
        let cancelCall: @convention(block) (Int) -> Void = { [weak self] id in self?.post(.cancelCall(id)) }
        let pullStream: @convention(block) (Int) -> Void = { [weak self] id in self?.post(.pullStream(id)) }
        let releaseHandle: @convention(block) (Int) -> Void = { [weak self] id in self?.post(.releaseHandle(id)) }
        let requestFrame: @convention(block) () -> Void = { [weak self] in
            self?.post(.requestFrame)
        }
        let collectGarbage: @convention(block) () -> Void = { [weak context] in
            if let context { GarbageCollector.collect(context.jsGlobalContextRef) }
        }
        let watchFrames: @convention(block) (Double) -> Void = { [weak self] milliseconds in
            self?.post(.watchFrames(milliseconds))
        }
        let recovered: @convention(block) () -> Void = { [weak self] in
            self?.post(.recovered)
        }
        let stats: @convention(block) () -> [String: Double] = { [weak self] in
            guard let self else { return [:] }
            return self.stats.withLock { $0.report() }
        }
        let globals: [String: Any] = [
            "__nativeCommit": commit,
            "__nativeInvoke": invoke,
            "__nativeCall": nativeCall,
            "__nativeCancel": cancelCall,
            "__nativePull": pullStream,
            "__nativeRelease": releaseHandle,
            "__nativeLog": log,
            "__nativeEvaluate": evaluate,
            "__nativeDiagnostic": diagnostic,
            "__nativeNow": now,
            "__nativeTimeOrigin": Date().timeIntervalSince1970 * 1000 - (ContinuousClock.now - origin).milliseconds,
            "__nativeGC": collectGarbage,
            "__nativeRequestFrame": requestFrame,
            "__nativeAction": action,
            "__nativeStats": stats,
            "__nativeWatchFrames": watchFrames,
            "__nativeRecovered": recovered,
            "__nativeProtocol": NodeStore.protocolVersion,
        ]
        for (name, value) in globals { context.globalObject.setValue(value, forProperty: name) }
        installTimers(into: context)
        installStorage(into: context)
        NativeFiles.shared.install(into: context)
        installHostAPIs(into: context)
    }

    private func installErrorReporting(into context: JSContext, maps: @escaping ScriptError.SourceMaps) {
        let reportError: @convention(block) (JSValue) -> Void = { [weak self] error in
            self?.post(.error(ScriptError(exception: error, maps: maps)))
        }
        context.globalObject.setValue(reportError, forProperty: "__nativeReportError")
        #if DEBUG
            showUnhandledRejections(in: context, maps: maps)
        #endif
    }

    #if DEBUG
        private func showUnhandledRejections(in context: JSContext, maps: @escaping ScriptError.SourceMaps) {
            typealias SetCallback = @convention(c) (JSGlobalContextRef, JSObjectRef, UnsafeMutablePointer<JSValueRef?>?) -> Void
            let everyLoadedImage = UnsafeMutableRawPointer(bitPattern: -2)
            guard let symbol = dlsym(everyLoadedImage, "JSGlobalContextSetUnhandledRejectionCallback") else { return }
            let rejected: @convention(block) (JSValue, JSValue) -> Void = { [weak self] _, reason in
                self?.post(.error(ScriptError(exception: reason, maps: maps)))
            }
            guard let function = JSValue(object: rejected, in: context),
                let callback = JSValueToObject(context.jsGlobalContextRef, function.jsValueRef, nil)
            else { return }
            unsafeBitCast(symbol, to: SetCallback.self)(context.jsGlobalContextRef, callback, nil)
        }
    #endif

    private func installTimers(into context: JSContext) {
        let setTimeout: @convention(block) (JSValue, JSValue) -> Int = { callback, delay in
            self.schedule(callback, after: delay, repeats: false)
        }
        let setInterval: @convention(block) (JSValue, JSValue) -> Int = { callback, delay in
            self.schedule(callback, after: delay, repeats: true)
        }
        let clearTimer: @convention(block) (Int) -> Void = { id in
            self.timers.removeValue(forKey: id)?.timer.invalidate()
        }
        let globals: [String: Any] = [
            "setTimeout": setTimeout,
            "setInterval": setInterval,
            "clearTimeout": clearTimer,
            "clearInterval": clearTimer,
        ]
        for (name, value) in globals { context.globalObject.setValue(value, forProperty: name) }
    }

    private func installStorage(into context: JSContext) {
        let loadStorage: @convention(block) () -> String = { [weak context] in
            guard let context, self.context === context else { return "{}" }
            return self.storage.load()
        }
        let saveStorage: @convention(block) (String) -> Void = { [weak context] json in
            guard let context, self.context === context else { return }
            self.storage.save(json)
        }
        let indexedDB: @convention(block) (String, JSValue) -> JSValue? = { [weak context] sql, parameters in
            guard let context, self.context === context else { return nil }
            do {
                return try self.indexedDB.run(sql, parameters, in: context)
            } catch {
                let message = (error as? IndexedDBError)?.message ?? error.localizedDescription
                context.exception = JSValue(newErrorFromMessage: message, in: context)
                return nil
            }
        }
        let environment: @convention(block) () -> String = {
            self.environment
        }
        let modules: @convention(block) () -> String = {
            self.modules
        }
        let frame: @convention(block) (Int) -> Array<Double> = { id in
            guard let frame = self.measuredFrames.withLock({ $0[id] }) else { return [] }
            return [frame.minX, frame.minY, frame.width, frame.height]
        }
        let globals: [String: Any] = [
            "__nativeStorageLoad": loadStorage,
            "__nativeStorageSave": saveStorage,
            "__nativeIndexedDB": indexedDB,
            "__nativeEnvironment": environment,
            "__nativeModules": modules,
            "__nativeFrame": frame,
        ]
        for (name, value) in globals { context.globalObject.setValue(value, forProperty: name) }
    }

    private func installHostAPIs(into context: JSContext) {
        typealias Fetch = @convention(block) (Int, String, JSValue, JSValue, JSValue, JSValue) -> Void
        let fetch: Fetch = { id, json, body, onResponse, onData, onEnd in
            let callbacks = NetworkClient.FetchCallbacks(onResponse: onResponse, onData: onData, onEnd: onEnd)
            self.network.fetch(id: id, json: json, body: body, callbacks: callbacks)
        }
        let cancelFetch: @convention(block) (Int) -> Void = { id in
            self.network.cancelFetch(id: id)
        }
        let pauseFetch: @convention(block) (Int, Bool) -> Void = { id, isPaused in
            self.network.pauseFetch(id: id, isPaused: isPaused)
        }
        let openSocket: @convention(block) (Int, String, String, JSValue) -> Void = { id, url, protocols, handlers in
            self.network.openSocket(id: id, url: url, protocols: protocols, handlers: handlers)
        }
        let sendSocket: @convention(block) (Int, JSValue) -> Void = { id, data in
            self.network.send(id: id, data: data)
        }
        let closeSocket: @convention(block) (Int, JSValue, String) -> Void = { id, code, reason in
            self.network.closeSocket(id: id, code: code.isNull ? nil : Int(code.toInt32()), reason: reason)
        }
        let randomFill: @convention(block) (JSValue) -> Void = { bytes in
            guard let context = JSContext.current() else { return }
            guard bytes.isTypedArray else {
                context.exception = JSValue(newErrorFromMessage: "The argument must be a TypedArray.", in: context)
                return
            }
            let status = bytes.withBytes(SecureRandom.fill) ?? errSecSuccess
            if status != errSecSuccess {
                context.exception = JSValue(newErrorFromMessage: "The platform's random source failed (\(status)).", in: context)
            }
        }
        let globals: [String: Any] = [
            "__nativeFetch": fetch,
            "__nativeFetchCancel": cancelFetch,
            "__nativeFetchPause": pauseFetch,
            "__nativeWebSocketOpen": openSocket,
            "__nativeWebSocketSend": sendSocket,
            "__nativeWebSocketClose": closeSocket,
            "__nativeRandomFill": randomFill,
        ]
        for (name, value) in globals { context.globalObject.setValue(value, forProperty: name) }
        crypto.install(into: context)
        TextCodec.install(into: context)
        #if DEBUG
            installInspector(into: context)
        #endif
    }

    private func schedule(_ callback: JSValue, after delay: JSValue, repeats: Bool) -> Int {
        let context = callback.context.jsGlobalContextRef
        guard callback.isObject, JSObjectIsFunction(context, JSValueToObject(context, callback.jsValueRef, nil)) else {
            callback.context.exception = callback.context.objectForKeyedSubscript("TypeError")
                .construct(withArguments: ["The timer callback must be a function."])
            return 0
        }
        let id = nextTimerID
        nextTimerID += 1
        let nesting = timerNesting + 1
        let requested = Double(max(delay.toInt32(), 0)) / 1000
        let interval = nesting > 5 ? max(requested, 0.004) : requested
        let extra = Array((JSContext.currentArguments() as? Array<JSValue> ?? []).dropFirst(2))
        let timer = Foundation.Timer(
            fire: Date(timeIntervalSinceNow: interval), interval: max(interval, 0.004), repeats: repeats
        ) { [weak self] _ in
            autoreleasepool { self?.assumeIsolated { $0.fire(id) } }
        }
        timer.tolerance = 0.001
        RunLoop.current.add(timer, forMode: .common)
        timers[id] = ScheduledTimer(
            timer: timer, callback: callback, arguments: extra, repeats: repeats, nesting: nesting)
        return id
    }

    private func fire(_ id: Int) {
        guard let timer = timers[id] else { return }
        if !timer.repeats { timers[id] = nil }
        let outer = timerNesting
        timerNesting = timer.nesting
        defer { timerNesting = outer }
        timer.callback.call(withArguments: timer.arguments)
    }
}

struct BundleIdentity: Equatable, Sendable {
    let version: String
    let protocolVersion: Int

    nonisolated init(version: String, protocolVersion: Int) {
        self.version = version
        self.protocolVersion = protocolVersion
    }

    nonisolated init?(_ value: JSValue?) {
        guard let value, value.isObject,
            let version = value.objectForKeyedSubscript("version"), version.isString,
            let protocolVersion = value.objectForKeyedSubscript("protocol"), protocolVersion.isNumber
        else { return nil }
        self.init(version: version.toString(), protocolVersion: Int(protocolVersion.toInt32()))
    }
}

extension ScriptEngine {
    struct Stats: Sendable {
        var nodes = 0
        var maxFrameGap = 0.0
        var applyTime = 0.0
        var calls = 0
        var commits = 0

        mutating func report() -> [String: Double] {
            defer {
                maxFrameGap = 0
                applyTime = 0
            }
            return [
                "nodes": Double(nodes), "maxFrameGapMs": maxFrameGap, "applyMs": applyTime, "calls": Double(calls),
                "commits": Double(commits),
            ]
        }
    }
}

nonisolated extension Duration {
    var milliseconds: Double {
        Double(components.seconds) * 1000 + Double(components.attoseconds) / 1e15
    }
}

#if DEBUG
    extension ScriptEngine {
        func has(_ function: String) -> Bool {
            guard let callee = context?.objectForKeyedSubscript(function) else { return false }
            return !callee.isUndefined
        }

        private func installInspector(into context: JSContext) {
            let inspect: @convention(block) (Int, String) -> Void = { [weak self] id, json in self?.post(.invoke(id, "inspect", json)) }
            context.globalObject.setValue(inspect, forProperty: "__nativeInspect")
            let reply: @convention(block) (Int, String) -> Void = { [weak self] id, json in self?.post(.invoke(id, "devtoolsReply", json)) }
            context.globalObject.setValue(reply, forProperty: "__nativeDevtoolsReply")
        }
    }
#endif
