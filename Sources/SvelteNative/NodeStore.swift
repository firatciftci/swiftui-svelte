import Observation
import SwiftUI

@Observable
final class NodeStore {
    nonisolated static let protocolVersion = 6

    private(set) var roots: [Int: Node] = [:]
    private(set) var bundleProtocolVersion: Int?
    private(set) var isCompatible = true
    private(set) var error: String?
    private(set) var hasRotors = false
    @ObservationIgnored private var nodes: [Int: Node] = [:]
    @ObservationIgnored private var names: Array<String> = []
    @ObservationIgnored private var dirty: Set<Int> = []
    @ObservationIgnored private var revision = 0
    @ObservationIgnored private var transitions: [Int: MotionCurve] = [:]
    @ObservationIgnored private var transitionEnds: [Int: Array<(id: Int, type: String)>] = [:]
    @ObservationIgnored var onTransitionEnd: (Int, String) -> Void = { _, _ in }
    @ObservationIgnored var onAnimationEnd: (Int) -> Void = { _ in }
    @ObservationIgnored private var resets = 0
    @ObservationIgnored private var presentationIDs: Set<Int> = []
    @ObservationIgnored private var hostIDs: Set<Int> = []
    @ObservationIgnored private var needsHosting = false
    @ObservationIgnored private(set) var hostingPasses = 0
    @ObservationIgnored private var feedbackIDs: Set<Int> = []
    @ObservationIgnored private var rotorIDs: Set<Int> = [] {
        didSet { if hasRotors == rotorIDs.isEmpty { hasRotors = !rotorIDs.isEmpty } }
    }
    @ObservationIgnored private var ownedNames: [String: Set<String>] = [:]
    @ObservationIgnored private var prerendered: Set<Int> = []
    @ObservationIgnored private var prerenderedMount: Int?
    @ObservationIgnored private var claimed: Set<Int> = []
    @ObservationIgnored private var edited: [Int: Set<String>] = [:]
    @ObservationIgnored private var hydration: Set<Int>?
    @ObservationIgnored let diagnostics: Diagnostics
    @ObservationIgnored let signals: Signals

    init(diagnostics: Diagnostics = Diagnostics()) {
        self.diagnostics = diagnostics
        signals = Signals(diagnostics: diagnostics)
        signals.write = { [weak self] key, value in
            guard let self, let node = nodes[key.node] else { return }
            node.setOwnAttribute(key.attribute, value)
            trackRotor(node, attribute: key.attribute)
        }
    }

    var nodeCount: Int { nodes.count }

    func node(_ id: Int) -> Node? { nodes[id] }

    func root(for mount: Int?) -> Node? { mount.flatMap { roots[$0] } }

    func dismissError() {
        error = nil
    }

    func reset(ownedNames: [String: Set<String>]) {
        roots = roots.filter { prerendered.contains($0.value.id) }
        bundleProtocolVersion = nil
        isCompatible = true
        nodes = nodes.filter { prerendered.contains($0.key) }
        names = []
        dirty = []
        transitions = [:]
        transitionEnds = [:]
        resets += 1
        presentationIDs.formIntersection(prerendered)
        hostIDs.formIntersection(prerendered)
        needsHosting = false
        feedbackIDs = []
        rotorIDs.formIntersection(prerendered)
        self.ownedNames = ownedNames
        signals.reset()
    }

    @discardableResult
    func apply(_ json: String, animation: String? = nil, completion: Int? = nil) -> Bool {
        let ended: (() -> Void)? = completion.map { id in { [weak self, epoch = resets] in self?.end(epoch) { $0.onAnimationEnd(id) } } }
        guard let animation, let value = try? JSONValue(parsing: animation) else {
            defer { ended?() }
            return commit(json)
        }
        let isInstant = value == .bool(false)
        var transaction = Transaction(animation: MotionCurve(value)?.animation)
        transaction.disablesAnimations = isInstant
        if let ended { transaction.addAnimationCompletion(criteria: .logicallyComplete, ended) }
        return withTransaction(transaction) { commit(json, isInstant: isInstant) }
    }

    private func end(_ epoch: Int, _ report: (NodeStore) -> Void) {
        if epoch == resets { report(self) }
    }

    private func commit(_ json: String, isInstant: Bool = false) -> Bool {
        Diagnostics.signposter.withIntervalSignpost("Apply batch") { applyBatch(json, isInstant: isInstant) }
    }

    private func applyBatch(_ json: String, isInstant: Bool) -> Bool {
        let batch: Batch
        switch decode(json) {
        case let .failure(failure):
            Diagnostics.logger.error("\(failure.description, privacy: .public)")
            error = failure.description
            return false
        case let .success(decoded):
            batch = decoded
        }
        if let version = batch.incompatibleVersion {
            bundleProtocolVersion = version
            isCompatible = false
            return true
        }
        if batch.hasRoot {
            bundleProtocolVersion = Self.protocolVersion
            isCompatible = true
        }
        if perform(batch) { finishHydration() }
        if error != nil { error = nil }
        if needsHosting { assignHosts() }
        for id in dirty {
            guard let parent = nodes[id] else { continue }
            let children = children(of: parent)
            let ends = transitionEnds.removeValue(forKey: id) ?? []
            if let curve = transitions[id], !isInstant {
                withAnimation(curve.animation, completionCriteria: .logicallyComplete) {
                    parent.children = children
                } completion: { [weak self, epoch = resets] in
                    self?.end(epoch) { store in for end in ends { store.onTransitionEnd(end.id, end.type) } }
                }
            } else {
                parent.children = children
                for end in ends { onTransitionEnd(end.id, end.type) }
            }
        }
        dirty.removeAll(keepingCapacity: true)
        for end in transitionEnds.values.joined() { onTransitionEnd(end.id, end.type) }
        transitionEnds.removeAll(keepingCapacity: true)
        for id in feedbackIDs { refreshButtonFeedback(from: id) }
        feedbackIDs.removeAll()
        transitions.removeAll(keepingCapacity: true)
        return true
    }

    private func children(of parent: Node) -> Array<Node> {
        var children: Array<Node> = []
        var childID = parent.firstID
        while let id = childID, let child = nodes[id] {
            children.append(child)
            childID = child.nextID
        }
        return children
    }

    private func decode(_ json: String) -> Result<Batch, BridgeError> {
        var json = json
        let names = names
        let nodes = nodes
        return json.withUTF8 { bytes in
            var reader = BridgeReader(bytes)
            var batch = Batch(names: names)
            var shadow = Shadow(nodes: nodes, prerendered: prerendered)
            return Result { () throws(BridgeError) -> Batch in
                try reader.open()
                while try !reader.isAtEnd() {
                    if let operation = try Self.operation(&reader, &batch, &shadow) {
                        batch.operations.append(operation)
                    }
                    if batch.incompatibleVersion != nil { return batch }
                }
                try reader.finish()
                return batch
            }
        }
    }

    private func perform(_ batch: Batch) -> Bool {
        names = batch.names
        var hydrates = false
        revision += 1
        for operation in batch.operations {
            switch operation {
            case let .root(id, mount):
                let root = claimRoot(id) ?? nodes[id] ?? Node(id: id, kind: .fragment, name: "", text: "")
                nodes[id] = root
                roots[mount] = root
                if mount == prerenderedMount { hydrates = true }
            case let .insert(parentID, beforeID, record):
                guard let parent = nodes[parentID] else { continue }
                let node = make(record)
                insert(node, into: parent, before: nodes[beforeID])
                revise(parent)
                if let curve = MotionTransition.curve(for: node.attributes) { transitions[parentID] = curve }
                awaitTransition(of: node, in: parentID, type: "introend")
            case let .adopt(parentID, beforeID, record):
                guard let parent = nodes[parentID] else { continue }
                insert(claim(record), into: parent, before: nodes[beforeID])
            case let .move(parentID, beforeID, id):
                guard let parent = nodes[parentID], let node = nodes[id] else { continue }
                if let previous = node.parentID.flatMap({ nodes[$0] }) { revise(previous) }
                insert(node, into: parent, before: nodes[beforeID])
                revise(parent)
                if !presentationIDs.isEmpty { needsHosting = true }
            case let .remove(id):
                remove(id)
            case let .attribute(id, name, value):
                guard let node = nodes[id] else { continue }
                let value = signals.apply(Signals.Key(node: id, attribute: name), value)
                if name == "signals" { signals.register(id, value) }
                node.setOwnAttribute(name, value)
                trackRotor(node, attribute: name)
                revise(node)
                if node.isPositioned, let parent = node.parentID.flatMap({ nodes[$0] }) { parent.positionChild() }
                if node.name == "dialog", Presenting.styles.contains(name) { registerKind(of: node) }
                if ButtonFeedback.attributes.contains(name) { feedbackIDs.insert(id) }
                if let value { AttributeChecks.check(name, value, on: node, diagnostics: diagnostics) }
            case let .text(id, text):
                if let node = nodes[id], node.kind == .text, node.text != text {
                    node.text = text
                    revise(node)
                }
            }
        }
        return hydrates
    }

    private func remove(_ id: Int) {
        guard let node = nodes[id] else { return }
        if let parent = node.parentID.flatMap({ nodes[$0] }) { revise(parent) }
        if let parentID = node.parentID {
            if let curve = MotionTransition.curve(for: node.attributes) { transitions[parentID] = curve }
            awaitTransition(of: node, in: parentID, type: "outroend")
        }
        detach(node)
        forget(node)
        if node.kind == .fragment { roots = roots.filter { $0.value !== node } }
        if let mount = prerenderedMount, roots[mount] == nil { finishHydration() }
    }

    private func trackRotor(_ node: Node, attribute: String = "rotor") {
        guard attribute == "rotor" else { return }
        if node.attributes["rotor"] != nil { rotorIDs.insert(node.id) } else { rotorIDs.remove(node.id) }
    }

    private func revise(_ node: Node) {
        var current: Node? = node
        while let node = current, node.layoutRevision != revision {
            node.layoutRevision = revision
            current = node.parentID.flatMap { nodes[$0] }
        }
    }

    private func awaitTransition(of node: Node, in parentID: Int, type: String) {
        guard node.listens(to: type), ["transition", "in", "out"].contains(where: { node.attributes[$0] != nil })
        else { return }
        transitionEnds[parentID, default: []].append((node.id, type))
    }

    private func make(_ record: Record, claiming: Bool = false) -> Node {
        if !prerendered.isEmpty { prerendered.remove(record.id) }
        guard let name = record.name else {
            let node = Node(id: record.id, kind: .text, name: "", text: record.text)
            nodes[record.id] = node
            return node
        }
        let node = Node(id: record.id, kind: .element, name: name, text: "")
        if let owned = ownedNames[name] { node.owned = owned }
        nodes[record.id] = node
        if Presenting.hoisted.contains(name) {
            presentationIDs.insert(record.id)
            needsHosting = true
        }
        node.declare(record.declared)
        if let declared = record.attributes["signals"] { signals.register(record.id, declared) }
        var attributes = record.attributes
        for (attribute, value) in record.attributes where SignalBinding.isBinding(value) {
            attributes[attribute] = signals.apply(Signals.Key(node: record.id, attribute: attribute), value)
        }
        node.setOwnAttributes(attributes)
        trackRotor(node)
        for (attribute, value) in attributes {
            AttributeChecks.check(attribute, value, on: node, diagnostics: diagnostics)
        }
        guard !record.children.isEmpty else {
            if ButtonFeedback.attributes.contains(where: { record.attributes[$0] != nil }) { node.refreshButtonFeedback() }
            return node
        }
        var children: Array<Node> = []
        children.reserveCapacity(record.children.count)
        for childRecord in record.children {
            let child = claiming ? claim(childRecord) : make(childRecord)
            child.parentID = record.id
            child.previousID = children.last?.id
            children.last?.nextID = child.id
            children.append(child)
        }
        node.firstID = children.first?.id
        node.lastID = children.last?.id
        node.children = children
        node.refreshButtonFeedback()
        return node
    }

    private func refreshButtonFeedback(from id: Int) {
        var current = nodes[id]
        while let node = current, node.refreshButtonFeedback() {
            current = node.parentID.flatMap { nodes[$0] }
        }
    }

    private func forget(_ node: Node) {
        nodes[node.id] = nil
        signals.forget(node.id)
        if presentationIDs.remove(node.id) != nil { needsHosting = true }
        rotorIDs.remove(node.id)
        var childID = node.firstID
        while let id = childID, let child = nodes[id] {
            childID = child.nextID
            forget(child)
        }
    }

    private func detach(_ node: Node) {
        guard let parentID = node.parentID, let parent = nodes[parentID] else { return }
        if node.hasButtonFeedback { feedbackIDs.insert(parentID) }
        if let previousID = node.previousID {
            nodes[previousID]?.nextID = node.nextID
        } else {
            parent.firstID = node.nextID
        }
        if let nextID = node.nextID {
            nodes[nextID]?.previousID = node.previousID
        } else {
            parent.lastID = node.previousID
        }
        node.parentID = nil
        node.previousID = nil
        node.nextID = nil
        dirty.insert(parentID)
    }

    private func insert(_ node: Node, into parent: Node, before next: Node?) {
        guard next !== node else { return }
        detach(node)
        if node.hasButtonFeedback { feedbackIDs.insert(parent.id) }
        let next = next?.parentID == parent.id ? next : nil
        let previousID = next.map(\.previousID) ?? parent.lastID
        node.previousID = previousID
        node.nextID = next?.id
        if let previousID { nodes[previousID]?.nextID = node.id } else { parent.firstID = node.id }
        if let next { next.previousID = node.id } else { parent.lastID = node.id }
        node.parentID = parent.id
        dirty.insert(parent.id)
    }

    private func host(of node: Node) -> Node? {
        var current = node
        while let parentID = current.parentID {
            guard let parent = nodes[parentID] else { return nil }
            if parent.kind == .fragment || Presenting.hosts.contains(parent.name) { return parent }
            current = parent
        }
        return nil
    }

    private func registerKind(of dialog: Node) {
        let kind = Presenting.kind(of: dialog)
        let anchor = Presenting.anchored.contains(kind) ? dialog.parentID.flatMap { nodes[$0] } : host(of: dialog)
        guard let anchor else { return }
        if !anchor.hostsPresentations { anchor.hostsPresentations = true }
        anchor.present(kind)
    }

    private func assignHosts() {
        needsHosting = false
        hostingPasses += 1
        var assigned: [Int: Array<Node>] = [:]
        for id in presentationIDs.sorted() {
            guard let node = nodes[id], let host = host(of: node) else { continue }
            assigned[host.id, default: []].append(node)
        }
        for id in hostIDs.subtracting(assigned.keys) {
            if let host = nodes[id], !host.presented.isEmpty { host.presented = [] }
        }
        for (id, presented) in assigned {
            guard let host = nodes[id], host.presented.map(\.id) != presented.map(\.id) else { continue }
            host.presented = presented
            #if DEBUG
                warnAboutWaiting(presented, in: host)
            #endif
        }
        hostIDs = Set(assigned.keys)
    }

    #if DEBUG
        private func warnAboutWaiting(_ presented: Array<Node>, in host: Node) {
            let hostName = host.kind == .fragment ? "SvelteView" : host.name
            for node in Presenting.waiting(presented) {
                diagnostics.report(
                    "A <\(node.name)> is waiting because its <\(hostName)> already shows one, and SwiftUI shows one <\(node.name)> at a time from the same <\(hostName)>. It appears when the first one closes. To show both at once, put the second inside the first.",
                    element: node.name,
                    location: node.location
                )
            }
        }
    #endif
}

private struct Record {
    let id: Int
    let name: String?
    let text: String
    let attributes: [String: JSONValue]
    var declared: Array<String> = []
    let children: Array<Record>
}

private enum Operation {
    case root(id: Int, mount: Int)
    case insert(parent: Int, before: Int, record: Record)
    case adopt(parent: Int, before: Int, record: Record)
    case move(parent: Int, before: Int, id: Int)
    case remove(Int)
    case attribute(id: Int, name: String, value: JSONValue?)
    case text(id: Int, text: String)
}

private struct Batch {
    var names: Array<String>
    var operations: Array<Operation> = []
    var hasRoot = false
    var incompatibleVersion: Int?
}

private struct Shadow {
    let nodes: [Int: Node]
    let prerendered: Set<Int>
    private var parents: [Int: Int] = [:]
    private var created: Set<Int> = []
    private var recreated: Set<Int> = []
    private var removed: Set<Int> = []

    init(nodes: [Int: Node], prerendered: Set<Int>) {
        self.nodes = nodes
        self.prerendered = prerendered
    }

    func isAlive(_ id: Int) -> Bool {
        guard created.contains(id) || (nodes[id] != nil && !prerendered.contains(id)) else { return false }
        var current = id
        while !removed.contains(current) {
            if let parent = parents[current] {
                guard parent != 0 else { return true }
                current = parent
                continue
            }
            guard let parent = nodes[current]?.parentID else { return true }
            guard !recreated.contains(parent) else { return false }
            current = parent
        }
        return false
    }

    private func isAncestor(_ ancestor: Int, of id: Int) -> Bool {
        var current: Int? = id
        while let node = current {
            if node == ancestor { return true }
            if let parent = parents[node] {
                current = parent == 0 ? nil : parent
            } else {
                current = nodes[node]?.parentID
            }
        }
        return false
    }

    private mutating func revive(_ id: Int, under parent: Int) {
        if nodes[id] != nil { recreated.insert(id) }
        created.insert(id)
        removed.remove(id)
        parents[id] = parent
    }

    mutating func create(_ id: Int) {
        revive(id, under: 0)
    }

    mutating func insert(_ record: Record, under parent: Int, verb: String) throws(BridgeError) {
        guard !isAlive(record.id) else {
            throw BridgeError(description: "\(verb) of node \(record.id), which already exists")
        }
        revive(record.id, under: parent)
        for child in record.children { try insert(child, under: record.id, verb: verb) }
    }

    mutating func move(_ id: Int, under parent: Int) throws(BridgeError) {
        guard isAlive(id) else { return }
        guard !isAncestor(id, of: parent) else {
            throw BridgeError(description: "Move of node \(id) into its own subtree")
        }
        parents[id] = parent
    }

    mutating func remove(_ id: Int) {
        removed.insert(id)
    }
}

extension NodeStore {
    var isHydrating: Bool { prerenderedMount != nil }

    func isPrerendered(_ id: Int) -> Bool {
        prerendered.contains(id)
    }

    func prerenderedRoot(of mount: Int) -> Int? {
        mount == prerenderedMount ? roots[mount]?.id : nil
    }

    @discardableResult
    func showSnapshot(_ json: String, mount: Int, ownedNames: [String: Set<String>]) -> Bool {
        self.ownedNames = ownedNames
        guard prerenderedMount == nil, roots.isEmpty, commit(json), roots.count == 1, let root = roots.values.first else {
            roots = [:]
            nodes = [:]
            names = []
            error = nil
            return false
        }
        roots = [mount: root]
        names = []
        prerendered = Set(nodes.keys)
        prerenderedMount = mount
        return true
    }

    func markEdited(_ id: Int, _ name: String) {
        if prerendered.contains(id) { edited[id, default: []].insert(name) }
    }

    func takeHydration() -> Set<Int>? {
        defer { hydration = nil }
        return hydration
    }

    func discardSnapshot() {
        guard let mount = prerenderedMount else { return }
        if let root = roots[mount], prerendered.contains(root.id) { roots[mount] = nil }
        claimed = []
        finishHydration()
    }

    private func claimRoot(_ id: Int) -> Node? {
        guard prerendered.contains(id), let root = nodes[id], root.kind == .fragment else { return nil }
        prerendered.remove(id)
        claimed.insert(id)
        root.firstID = nil
        root.lastID = nil
        dirty.insert(id)
        return root
    }

    private func claim(_ record: Record) -> Node {
        guard prerendered.contains(record.id), let node = nodes[record.id],
            node.kind == (record.name == nil ? .text : .element), node.name == record.name ?? ""
        else { return make(record, claiming: true) }
        prerendered.remove(record.id)
        claimed.insert(record.id)
        node.parentID = nil
        node.previousID = nil
        node.nextID = nil
        guard record.name != nil else {
            if node.text != record.text { node.text = record.text }
            return node
        }
        var attributes = record.attributes
        for name in edited[record.id] ?? [] { attributes[name] = node.attributes[name] }
        node.declare(record.declared)
        node.setOwnAttributes(attributes)
        trackRotor(node)
        for (attribute, value) in record.attributes {
            AttributeChecks.check(attribute, value, on: node, diagnostics: diagnostics)
        }
        var children: Array<Node> = []
        children.reserveCapacity(record.children.count)
        for childRecord in record.children {
            let child = claim(childRecord)
            child.parentID = record.id
            child.previousID = children.last?.id
            children.last?.nextID = child.id
            children.append(child)
        }
        node.firstID = children.first?.id
        node.lastID = children.last?.id
        if node.children.map(ObjectIdentifier.init) != children.map(ObjectIdentifier.init) { node.children = children }
        node.refreshButtonFeedback()
        return node
    }

    private func finishHydration() {
        for id in prerendered {
            nodes[id] = nil
            if presentationIDs.remove(id) != nil { needsHosting = true }
            rotorIDs.remove(id)
        }
        hydration = claimed
        prerendered = []
        prerenderedMount = nil
        claimed = []
        edited = [:]
    }
}

extension NodeStore {
    private static func operation(
        _ reader: inout BridgeReader,
        _ batch: inout Batch,
        _ shadow: inout Shadow
    ) throws(BridgeError) -> Operation? {
        switch try reader.int() {
        case 0:
            let id = try reader.int()
            let version = try reader.int()
            guard version == protocolVersion else {
                batch.incompatibleVersion = version
                return nil
            }
            let mount = try reader.int()
            shadow.create(id)
            batch.hasRoot = true
            return .root(id: id, mount: mount)
        case let opcode where opcode == 1 || opcode == 8:
            let parent = try reader.int()
            let before = try reader.int()
            let record = try record(&reader, batch.names)
            let verb = opcode == 1 ? "Insert" : "Adopt"
            guard shadow.isAlive(parent) else { throw BridgeError(description: "\(verb) into unknown parent \(parent)") }
            try shadow.insert(record, under: parent, verb: verb)
            return opcode == 1
                ? .insert(parent: parent, before: before, record: record) : .adopt(parent: parent, before: before, record: record)
        case 2:
            let parent = try reader.int()
            let before = try reader.int()
            let id = try reader.int()
            guard shadow.isAlive(parent) else { throw BridgeError(description: "Move into unknown parent \(parent)") }
            try shadow.move(id, under: parent)
            return .move(parent: parent, before: before, id: id)
        case 3:
            let id = try reader.int()
            shadow.remove(id)
            return .remove(id)
        case 4:
            let id = try reader.int()
            let name = try name(try reader.int(), in: batch.names)
            let value = try reader.value()
            return .attribute(id: id, name: name, value: value == .null ? nil : value)
        case 5:
            let id = try reader.int()
            return .attribute(id: id, name: try name(try reader.int(), in: batch.names), value: nil)
        case 6:
            let id = try reader.int()
            return .text(id: id, text: try reader.string())
        case 7:
            batch.names.append(try reader.string())
            return nil
        case let opcode:
            throw BridgeError(description: "Unknown opcode \(opcode)")
        }
    }

    private static func name(_ ref: Int, in names: Array<String>) throws(BridgeError) -> String {
        guard names.indices.contains(ref) else { throw BridgeError(description: "Unknown name \(ref)") }
        return names[ref]
    }

    static let maximumRecordDepth = 1024

    private static func record(_ reader: inout BridgeReader, _ names: Array<String>, depth: Int = 1) throws(BridgeError) -> Record {
        guard depth <= maximumRecordDepth else {
            throw BridgeError(description: "Node record nested more than \(maximumRecordDepth) levels deep")
        }
        let id = try reader.int()
        guard id != 0 else { throw BridgeError(description: "Node record with ID 0") }
        if id < 0 { return Record(id: -id, name: nil, text: try reader.string(), attributes: [:], children: []) }
        let name = try name(try reader.int(), in: names)
        var attributes: [String: JSONValue] = [:]
        var declared: Array<String> = []
        for _ in 0..<max(0, try reader.int()) {
            let key = try Self.name(try reader.int(), in: names)
            let value = try reader.value()
            if value == .null { declared.append(key) } else { attributes[key] = value }
        }
        let count = max(0, try reader.int())
        var children: Array<Record> = []
        children.reserveCapacity(min(count, 1024))
        for _ in 0..<count { children.append(try record(&reader, names, depth: depth + 1)) }
        return Record(id: id, name: name, text: "", attributes: attributes, declared: declared, children: children)
    }
}
