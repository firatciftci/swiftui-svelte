import Foundation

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

    func dragData(_ id: Int) -> DragPayload {
        guard isCurrent, !store.isPrerendered(id) else { return DragPayload(value: [:]) }
        queueInputs()
        sendQueuedCalls()
        engine.stats.withLock { $0.calls += 1 }
        let json = engine.sync { $0.string("__svelteDragStart", [.json(JSONValue(id))]) }
        drain()
        let value = json.flatMap { try? JSONDecoder().decode(JSONValue.self, from: Data($0.utf8)) }
        return DragPayload(value: value ?? [:])
    }
}
