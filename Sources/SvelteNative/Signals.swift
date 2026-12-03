import SwiftUI

struct SignalSource: Equatable {
    enum Kind: String {
        case drag, scroll

        var rest: JSONValue {
            switch self {
            case .drag:
                let origin: JSONValue = ["x": 0, "y": 0]
                return [
                    "active": false, "translation": origin, "location": origin, "start": origin, "velocity": origin,
                    "predictedEnd": origin,
                ]
            case .scroll:
                return ["active": false, "x": 0, "y": 0, "width": 0, "height": 0, "contentWidth": 0, "contentHeight": 0]
            }
        }
    }

    let id: Int
    let kind: Kind
    let isLive: Bool
    let hasEnd: Bool
    let release: JSONValue?
    let distance: Double?

    init?(_ value: JSONValue) {
        guard case let .object(fields) = value, let id = fields["id"]?.integer,
            let kind = fields["kind"]?.string.flatMap(Kind.init(rawValue:))
        else { return nil }
        self.id = id
        self.kind = kind
        isLive = fields["live"]?.isTrue ?? true
        hasEnd = fields["end"]?.isTrue ?? false
        release = fields["release"]
        distance = fields["distance"]?.number.map { Swift.max($0, 0) }
    }

    static func all(in value: JSONValue?) -> Array<Self> {
        guard case let .array(items)? = value else { return [] }
        return items.compactMap(Self.init)
    }
}

final class Signals {
    struct Key: Hashable {
        let node: Int
        let attribute: String
    }

    private struct Owned {
        let node: Int
        var source: SignalSource
        var values: JSONValue
    }

    private struct Bound {
        let binding: SignalBinding
        let sources: Set<Int>
        var value: JSONValue?
    }

    private var sources: [Int: Owned] = [:]
    private var bindings: [Key: Bound] = [:]
    private var bySource: [Int: Set<Key>] = [:]
    private var byEnvironment: Set<Key> = []
    private var byTime: Set<Key> = []
    private var changed: Set<Int> = []
    private let frames = FrameMonitor()
    private let diagnostics: Diagnostics
    var origin = ContinuousClock.now
    var environment: JSONValue = .object([:])
    var write: (Key, JSONValue?) -> Void = { _, _ in }
    var send: (_ id: Int, _ values: JSONValue, _ phase: String, _ waits: Bool) -> Void = { _, _, _, _ in }

    init(diagnostics: Diagnostics) {
        self.diagnostics = diagnostics
        frames.onFrame = { [weak self] _ in self?.tick() ?? false }
    }

    isolated deinit {
        frames.stop()
    }

    func reset() {
        sources = [:]
        bindings = [:]
        bySource = [:]
        byEnvironment = []
        byTime = []
        changed = []
        frames.stop()
    }

    func apply(_ key: Key, _ value: JSONValue?) -> JSONValue? {
        unbind(key)
        guard let value, SignalBinding.isBinding(value) else { return value }
        let binding: SignalBinding
        do {
            binding = try SignalBinding(parsing: value)
        } catch {
            report(key, "can't be computed natively because the binding \(error.message)")
            return nil
        }
        let sources = binding.sourceIDs
        var bound = Bound(binding: binding, sources: sources)
        bound.value = evaluate(key, bound)
        bindings[key] = bound
        for id in sources { bySource[id, default: []].insert(key) }
        if binding.readsEnvironment { byEnvironment.insert(key) }
        if binding.readsTime {
            byTime.insert(key)
            frames.resume()
        }
        return bound.value
    }

    func register(_ node: Int, _ value: JSONValue?) {
        let declared = SignalSource.all(in: value)
        let ids = Set(declared.map(\.id))
        for (id, owned) in sources where owned.node == node && !ids.contains(id) { sources[id] = nil }
        for source in declared {
            if var owned = sources[source.id], owned.node == node {
                owned.source = source
                sources[source.id] = owned
            } else {
                sources[source.id] = Owned(node: node, source: source, values: source.kind.rest)
                refresh(source: source.id)
            }
        }
    }

    func forget(_ node: Int) {
        for key in bindings.keys where key.node == node { unbind(key) }
        for (id, owned) in sources where owned.node == node { sources[id] = nil }
    }

    func update(_ id: Int, _ values: JSONValue) {
        guard var owned = sources[id], owned.values != values else { return }
        owned.values = values
        sources[id] = owned
        refresh(source: id)
        guard owned.source.isLive else { return }
        if changed.isEmpty {
            DispatchQueue.main.async { [weak self] in self?.flushChanges() }
        }
        changed.insert(id)
    }

    func end(_ id: Int, with final: JSONValue) {
        guard let owned = sources[id], owned.values["active"] == .bool(true) else { return }
        changed.remove(id)
        let isReduced = environment["reduceMotion"] == .bool(true)
        let curve = isReduced ? nil : owned.source.release.flatMap(MotionCurve.from)
        withTransaction(Transaction(animation: curve?.animation)) {
            sources[id]?.values = final
            if owned.source.hasEnd || owned.source.isLive { send(id, final, "end", owned.source.hasEnd) }
            update(id, owned.source.kind.rest)
            changed.remove(id)
        }
    }

    func cancel(_ id: Int) {
        guard case var .object(fields)? = sources[id]?.values, fields["active"] == .bool(true) else { return }
        fields["active"] = false
        end(id, with: .object(fields))
    }

    func scroll(_ id: Int, _ geometry: [String: JSONValue]) {
        guard case var .object(fields)? = sources[id]?.values else { return }
        fields.merge(geometry) { _, new in new }
        update(id, .object(fields))
    }

    func scrollPhase(_ id: Int, isActive: Bool) {
        guard case var .object(fields)? = sources[id]?.values, fields["active"] != .bool(isActive) else { return }
        fields["active"] = .bool(isActive)
        update(id, .object(fields))
        if !isActive { settle(id) }
    }

    func settle(_ id: Int) {
        guard let owned = sources[id] else { return }
        changed.remove(id)
        send(id, owned.values, "settle", false)
    }

    func updateEnvironment(_ environment: JSONValue) {
        guard environment != self.environment else { return }
        self.environment = environment
        for key in byEnvironment { reevaluate(key) }
    }

    private func flushChanges() {
        let ids = changed
        changed = []
        for id in ids.sorted() {
            if let values = sources[id]?.values { send(id, values, "change", false) }
        }
    }

    private func tick() -> Bool {
        for key in byTime { reevaluate(key) }
        return !byTime.isEmpty
    }

    private func refresh(source id: Int) {
        for key in bySource[id] ?? [] { reevaluate(key) }
    }

    private func reevaluate(_ key: Key) {
        guard var bound = bindings[key] else { return }
        let value = evaluate(key, bound)
        guard value != bound.value else { return }
        bound.value = value
        bindings[key] = bound
        write(key, value)
    }

    private func evaluate(_ key: Key, _ bound: Bound) -> JSONValue? {
        let sources = sources
        let inputs = SignalInputs(
            source: { id in sources[id]?.values }, environment: environment,
            time: (ContinuousClock.now - origin).milliseconds / 1000)
        do {
            let value = try bound.binding.value(inputs)
            return value == .null ? nil : value
        } catch {
            report(key, "can't be computed natively because it \(error.message)")
            return bound.value
        }
    }

    private func unbind(_ key: Key) {
        guard let bound = bindings.removeValue(forKey: key) else { return }
        for id in bound.sources {
            bySource[id]?.remove(key)
            if bySource[id]?.isEmpty == true { bySource[id] = nil }
        }
        byEnvironment.remove(key)
        byTime.remove(key)
    }

    private func report(_ key: Key, _ message: String) {
        diagnostics.report("The \(key.attribute) attribute \(message).", attribute: key.attribute)
    }
}

extension JSONValue {
    subscript(key: String) -> JSONValue? {
        guard case let .object(fields) = self else { return nil }
        return fields[key]
    }
}

extension SvelteRuntime {
    func connectSignals() {
        store.signals.origin = engine.origin
        store.signals.environment = .object(environment)
        store.signals.send = { [weak self] id, values, phase, waits in
            self?.call("__svelteSignal", [JSONValue(id), values, .string(phase)], waits: waits)
        }
    }
}
