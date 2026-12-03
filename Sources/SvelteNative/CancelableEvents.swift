extension SvelteRuntime {
    func dispatchCancelable(_ id: Int, _ type: String, _ payload: JSONValue = .null) -> Bool {
        guard isCurrent, !store.isPrerendered(id) else {
            dispatch(id, type, payload)
            return false
        }
        queueInputs()
        sendQueuedCalls()
        engine.stats.withLock { $0.calls += 1 }
        let arguments: Array<ScriptArgument> = [.json(JSONValue(id)), .json(.string(type)), .json(payload)]
        let isCanceled = engine.sync { $0.call("__svelteDispatch", arguments) }
        drain()
        return isCanceled
    }
}
