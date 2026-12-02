struct PendingInputs {
    private var queue: Array<(id: Int, text: String)> = []
    private var sent: [Int: String] = [:]

    mutating func hold(_ text: String, for id: Int) {
        if let index = queue.firstIndex(where: { $0.id == id }) {
            queue[index].text = text
        } else {
            queue.append((id, text))
        }
    }

    func contains(_ id: Int) -> Bool {
        queue.contains { $0.id == id }
    }

    mutating func discard(_ id: Int) {
        queue.removeAll { $0.id == id }
    }

    mutating func forget(_ id: Int) {
        discard(id)
        sent[id] = nil
    }

    func isStaleEcho(_ value: String, of id: Int) -> Bool {
        contains(id) && sent[id] == value
    }

    mutating func next() -> (id: Int, text: String)? {
        guard !queue.isEmpty else { return nil }
        let input = queue.removeFirst()
        sent[input.id] = input.text
        return input
    }
}

extension SvelteRuntime {
    func edit(_ node: Node, _ name: String, to value: JSONValue, event: String, payload: ScriptArgument? = nil) {
        guard node.attributes[name] != value else { return }
        node.setOwnAttribute(name, value)
        dispatch(node.id, event, argument: payload ?? .json(value), waits: true)
    }

    func commit(_ node: Node, _ name: String, to value: JSONValue) {
        guard node.attributes[name] != value else { return }
        node.setOwnAttribute(name, value)
        for event in ["input", "change"] { dispatch(node.id, event, argument: .json(value), waits: true) }
    }

    func deferInput(_ id: Int, _ text: String) {
        inputs.hold(text, for: id)
    }

    func sendInput(_ id: Int, _ text: String) {
        inputs.hold(text, for: id)
        flushInputs()
    }

    func flushInput(_ id: Int) {
        if inputs.contains(id) { flushInputs() }
    }

    func queueInputs() {
        guard isCurrent else {
            inputs = PendingInputs()
            return
        }
        while let (id, text) = inputs.next() {
            call("__svelteDispatch", [JSONValue(id), "input", .string(text)], waits: false)
        }
    }

    func flushInputs() {
        queueInputs()
        sendQueuedCalls()
    }
}
