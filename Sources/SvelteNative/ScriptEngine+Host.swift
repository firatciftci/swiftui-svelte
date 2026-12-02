import Foundation
import Synchronization

extension ScriptEngine {
    func installTimers(into context: any ScriptContext) {
        let setTimeout = context.function { [weak self] context, arguments in
            nonisolated(unsafe) let arguments = arguments
            nonisolated(unsafe) let context = context
            let id = self?.assumeIsolated { $0.schedule(arguments, repeats: false, in: context) } ?? 0
            return context.number(Double(id))
        }
        let setInterval = context.function { [weak self] context, arguments in
            nonisolated(unsafe) let arguments = arguments
            nonisolated(unsafe) let context = context
            let id = self?.assumeIsolated { $0.schedule(arguments, repeats: true, in: context) } ?? 0
            return context.number(Double(id))
        }
        let clearTimer = context.function { [weak self] context, arguments in
            let id = Int(arguments.argument(0, in: context).toInt32())
            self?.assumeIsolated { $0.timers.removeValue(forKey: id)?.timer.invalidate() }
            return context.undefined()
        }
        context.setGlobal("setTimeout", setTimeout)
        context.setGlobal("setInterval", setInterval)
        context.setGlobal("clearTimeout", clearTimer)
        context.setGlobal("clearInterval", clearTimer)
    }

    func installStorage(into context: any ScriptContext) {
        let loadStorage = context.function { [weak self, weak context] current, _ in
            guard let self, let owner = context else { return current.string("{}") }
            nonisolated(unsafe) let context = owner
            let json = self.assumeIsolated { $0.context === context ? $0.storage.load() : nil }
            return current.string(json ?? "{}")
        }
        let saveStorage = context.function { [weak self, weak context] current, arguments in
            guard let self, let owner = context else { return current.undefined() }
            nonisolated(unsafe) let context = owner
            let json = arguments.argument(0, in: current).toString() ?? ""
            self.assumeIsolated { engine in
                guard engine.context === context else { return }
                engine.storage.save(json)
            }
            return current.undefined()
        }
        let indexedDB = context.function { [weak self, weak context] current, arguments in
            guard let self, let owner = context else { return current.null() }
            nonisolated(unsafe) let context = owner
            let sql = arguments.argument(0, in: current).toString() ?? ""
            nonisolated(unsafe) let parameters = arguments.argument(1, in: current)
            nonisolated(unsafe) let current = current
            do {
                let result = try self.assumeIsolated { engine -> Unchecked<any ScriptValue> in
                    guard engine.context === context else { return Unchecked(current.null()) }
                    return Unchecked(try engine.indexedDB.run(sql, parameters, in: current))
                }
                return result.value
            } catch {
                current.exception = current.error((error as? IndexedDBError)?.message ?? error.localizedDescription)
                return current.null()
            }
        }
        let environment = context.function { [weak self] current, _ in
            current.string(self?.assumeIsolated { $0.environment } ?? "{}")
        }
        let modules = context.function { [weak self] current, _ in
            current.string(self?.assumeIsolated { $0.modules } ?? "{}")
        }
        context.setGlobal("__nativeStorageLoad", loadStorage)
        context.setGlobal("__nativeStorageSave", saveStorage)
        context.setGlobal("__nativeIndexedDB", indexedDB)
        context.setGlobal("__nativeEnvironment", environment)
        context.setGlobal("__nativeModules", modules)
    }

    func installHostAPIs(into context: any ScriptContext) {
        let fetch = context.function { [weak self] context, arguments in
            let id = Int(arguments.argument(0, in: context).toInt32())
            let json = arguments.argument(1, in: context).toString() ?? ""
            nonisolated(unsafe) let body = arguments.argument(2, in: context)
            nonisolated(unsafe) let callbacks = NetworkClient.FetchCallbacks(
                onResponse: arguments.argument(3, in: context), onData: arguments.argument(4, in: context),
                onEnd: arguments.argument(5, in: context))
            self?.assumeIsolated { $0.network.fetch(id: id, json: json, body: body, callbacks: callbacks) }
            return context.undefined()
        }
        let cancelFetch = context.function { [weak self] context, arguments in
            let id = Int(arguments.argument(0, in: context).toInt32())
            self?.assumeIsolated { $0.network.cancelFetch(id: id) }
            return context.undefined()
        }
        let pauseFetch = context.function { [weak self] context, arguments in
            let id = Int(arguments.argument(0, in: context).toInt32())
            let isPaused = arguments.argument(1, in: context).toString() == "true"
            self?.assumeIsolated { $0.network.pauseFetch(id: id, isPaused: isPaused) }
            return context.undefined()
        }
        let openSocket = context.function { [weak self] context, arguments in
            let id = Int(arguments.argument(0, in: context).toInt32())
            let url = arguments.argument(1, in: context).toString() ?? ""
            let protocols = arguments.argument(2, in: context).toString() ?? ""
            nonisolated(unsafe) let handlers = arguments.argument(3, in: context)
            self?.assumeIsolated { $0.network.openSocket(id: id, url: url, protocols: protocols, handlers: handlers) }
            return context.undefined()
        }
        let sendSocket = context.function { [weak self] context, arguments in
            let id = Int(arguments.argument(0, in: context).toInt32())
            nonisolated(unsafe) let data = arguments.argument(1, in: context)
            self?.assumeIsolated { $0.network.send(id: id, data: data) }
            return context.undefined()
        }
        let closeSocket = context.function { [weak self] context, arguments in
            let id = Int(arguments.argument(0, in: context).toInt32())
            let code = arguments.argument(1, in: context)
            let reason = arguments.argument(2, in: context).toString() ?? ""
            let closeCode: Int? = code.isNull ? nil : Int(code.toInt32())
            self?.assumeIsolated { $0.network.closeSocket(id: id, code: closeCode, reason: reason) }
            return context.undefined()
        }
        let randomFill = context.function { context, arguments in
            let bytes = arguments.argument(0, in: context)
            guard bytes.isTypedArray else {
                context.exception = context.error("The argument must be a TypedArray.")
                return context.undefined()
            }
            let status =
                bytes.withBytes { buffer -> OSStatus in
                    guard let base = buffer.baseAddress else { return errSecSuccess }
                    return SecRandomCopyBytes(kSecRandomDefault, buffer.count, base)
                } ?? errSecSuccess
            if status != errSecSuccess {
                context.exception = context.error("The platform's random source failed (\(status)).")
            }
            return context.undefined()
        }
        context.setGlobal("__nativeFetch", fetch)
        context.setGlobal("__nativeFetchCancel", cancelFetch)
        context.setGlobal("__nativeFetchPause", pauseFetch)
        context.setGlobal("__nativeWebSocketOpen", openSocket)
        context.setGlobal("__nativeWebSocketSend", sendSocket)
        context.setGlobal("__nativeWebSocketClose", closeSocket)
        context.setGlobal("__nativeRandomFill", randomFill)
        crypto.install(into: context)
        TextCodec.install(into: context)
    }

    func schedule(_ arguments: Array<any ScriptValue>, repeats: Bool, in context: any ScriptContext) -> Int {
        let callback = arguments.argument(0, in: context)
        guard callback.isFunction else {
            context.exception = context.typeError("The timer callback must be a function.")
            return 0
        }
        let id = nextTimerID
        nextTimerID += 1
        let nesting = timerNesting + 1
        let requested = Double(max(arguments.argument(1, in: context).toInt32(), 0)) / 1000
        let interval = nesting > 5 ? max(requested, 0.004) : requested
        let extra = Array(arguments.dropFirst(2))
        let timer = Foundation.Timer(
            fire: Date(timeIntervalSinceNow: interval), interval: max(interval, 0.004), repeats: repeats
        ) { [weak self] _ in
            autoreleasepool { self?.assumeIsolated { $0.fire(id) } }
        }
        timer.tolerance = 0.001
        RunLoop.current.add(timer, forMode: .common)
        timers[id] = ScheduledTimer(timer: timer, callback: callback, arguments: extra, repeats: repeats, nesting: nesting)
        return id
    }

    func fire(_ id: Int) {
        guard let timer = timers[id] else { return }
        if !timer.repeats { timers[id] = nil }
        let outer = timerNesting
        timerNesting = timer.nesting
        defer { timerNesting = outer }
        _ = timer.callback.call(timer.arguments)
    }
}
