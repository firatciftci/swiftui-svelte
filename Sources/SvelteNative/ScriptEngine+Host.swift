import Foundation
import Synchronization

extension ScriptEngine {
    func installTimers(into context: any ScriptContext) {
        let setTimeout = context.function { [self] context, arguments in
            context.number(Double(schedule(arguments, repeats: false, in: context)))
        }
        let setInterval = context.function { [self] context, arguments in
            context.number(Double(schedule(arguments, repeats: true, in: context)))
        }
        let clearTimer = context.function { [self] context, arguments in
            timers.removeValue(forKey: Int(arguments.argument(0, in: context).toInt32()))?.timer.invalidate()
            return context.undefined()
        }
        context.setGlobal("setTimeout", setTimeout)
        context.setGlobal("setInterval", setInterval)
        context.setGlobal("clearTimeout", clearTimer)
        context.setGlobal("clearInterval", clearTimer)
    }

    func installStorage(into context: any ScriptContext) {
        let identity = ObjectIdentifier(context)
        let loadStorage = context.function { [self] current, _ in
            current.string(isCurrent(identity) ? storage.load() : "{}")
        }
        let saveStorage = context.function { [self] current, arguments in
            if isCurrent(identity) { storage.save(arguments.argument(0, in: current).toString() ?? "") }
            return current.undefined()
        }
        let indexedDB = context.function { [self] current, arguments in
            guard isCurrent(identity) else { return current.null() }
            do {
                return try self.indexedDB.run(
                    arguments.argument(0, in: current).toString() ?? "", arguments.argument(1, in: current), in: current)
            } catch {
                current.exception = current.error((error as? IndexedDBError)?.message ?? error.localizedDescription)
                return current.null()
            }
        }
        let environment = context.function { [self] current, _ in
            current.string(self.environment)
        }
        let modules = context.function { [self] current, _ in
            current.string(self.modules)
        }
        let frame = context.function { [self] current, arguments in
            guard let frame = measuredFrames.withLock({ $0[Int(arguments.argument(0, in: current).toInt32())] }) else {
                return current.array([])
            }
            return current.array([frame.minX, frame.minY, frame.width, frame.height].map(current.number))
        }
        context.setGlobal("__nativeStorageLoad", loadStorage)
        context.setGlobal("__nativeStorageSave", saveStorage)
        context.setGlobal("__nativeIndexedDB", indexedDB)
        context.setGlobal("__nativeEnvironment", environment)
        context.setGlobal("__nativeModules", modules)
        context.setGlobal("__nativeFrame", frame)
    }

    func installHostAPIs(into context: any ScriptContext) {
        let fetch = context.function { [self] context, arguments in
            network.fetch(
                id: Int(arguments.argument(0, in: context).toInt32()), json: arguments.argument(1, in: context).toString() ?? "",
                body: arguments.argument(2, in: context),
                callbacks: NetworkClient.FetchCallbacks(
                    onResponse: arguments.argument(3, in: context), onData: arguments.argument(4, in: context),
                    onEnd: arguments.argument(5, in: context)))
            return context.undefined()
        }
        let cancelFetch = context.function { [self] context, arguments in
            network.cancelFetch(id: Int(arguments.argument(0, in: context).toInt32()))
            return context.undefined()
        }
        let pauseFetch = context.function { [self] context, arguments in
            network.pauseFetch(
                id: Int(arguments.argument(0, in: context).toInt32()),
                isPaused: arguments.argument(1, in: context).toString() == "true")
            return context.undefined()
        }
        let openSocket = context.function { [self] context, arguments in
            network.openSocket(
                id: Int(arguments.argument(0, in: context).toInt32()), url: arguments.argument(1, in: context).toString() ?? "",
                protocols: arguments.argument(2, in: context).toString() ?? "", handlers: arguments.argument(3, in: context))
            return context.undefined()
        }
        let sendSocket = context.function { [self] context, arguments in
            network.send(id: Int(arguments.argument(0, in: context).toInt32()), data: arguments.argument(1, in: context))
            return context.undefined()
        }
        let closeSocket = context.function { [self] context, arguments in
            let code = arguments.argument(1, in: context)
            network.closeSocket(
                id: Int(arguments.argument(0, in: context).toInt32()), code: code.isNull ? nil : Int(code.toInt32()),
                reason: arguments.argument(2, in: context).toString() ?? "")
            return context.undefined()
        }
        let randomFill = context.function { context, arguments in
            let bytes = arguments.argument(0, in: context)
            guard bytes.isTypedArray else {
                context.exception = context.error("The argument must be a TypedArray.")
                return context.undefined()
            }
            let status = bytes.withBytes(SecureRandom.fill) ?? errSecSuccess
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
        #if DEBUG
            installInspector(into: context)
        #endif
    }

    private func isCurrent(_ identity: ObjectIdentifier) -> Bool {
        context.map(ObjectIdentifier.init) == identity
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
