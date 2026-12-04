import Observation

@Observable
final class RotorRegistry {
    typealias Rotor = (name: String, entries: Array<RotorEntry>)
    private typealias Entry = (names: Array<String>, entry: RotorEntry)

    private static let hosts = Presenting.hoisted.union(["sn-screen"])

    private var revision = 0
    @ObservationIgnored var node: (Int) -> Node? = { _ in nil }
    @ObservationIgnored private var ids: Set<Int> = []
    @ObservationIgnored private var ancestors: Set<Int> = []
    @ObservationIgnored private var entries: [Int: Entry] = [:]
    @ObservationIgnored private var rotors: [Int: Array<Rotor>] = [:]
    @ObservationIgnored private var lastEntries: [Int: Node] = [:]
    @ObservationIgnored private var added: Array<Int> = []
    @ObservationIgnored private var walked: Set<Int> = []
    @ObservationIgnored private var isStale = true
    @ObservationIgnored private var isPending = false

    func list(for host: Node) -> Array<Rotor> {
        access(keyPath: \.revision)
        settle()
        return rotors[host.id] ?? []
    }

    func settle() {
        if !isStale, !added.isEmpty { appendAdded() }
        if isStale { rebuild() }
        isPending = false
        walked = []
    }

    func track(_ node: Node, attribute: String = "rotor") {
        switch attribute {
        case "rotor" where node.attributes["rotor"] != nil:
            if ids.insert(node.id).inserted {
                added.append(node.id)
                notify()
            } else {
                relabel(node.id)
            }
        case "rotor": forget(node.id)
        case "aria-label" where ids.contains(node.id): relabel(node.id)
        default: break
        }
    }

    func forget(_ id: Int) {
        guard ids.remove(id) != nil else { return }
        entries[id] = nil
        invalidate()
    }

    func keep(_ kept: Set<Int>) {
        for id in ids where !kept.contains(id) { forget(id) }
    }

    func moved(_ node: Node, in parent: Node) {
        if entries[node.id] != nil || ancestors.contains(node.id) { invalidate() }
        if !ids.isEmpty, walked.insert(parent.id).inserted { edited(parent) }
    }

    func edited(_ start: Node) {
        guard !ids.isEmpty else { return }
        var current: Node? = start
        while let candidate = current, !Self.hosts.contains(candidate.name) {
            if entries[candidate.id] != nil { relabel(candidate.id) }
            current = candidate.parentID.flatMap(node)
        }
    }

    private func relabel(_ id: Int) {
        entries[id] = nil
        invalidate()
    }

    private func invalidate() {
        isStale = true
        notify()
    }

    private func notify() {
        guard !isPending else { return }
        isPending = true
        revision += 1
    }

    private func entry(_ node: Node) -> Entry {
        if let entry = entries[node.id] { return entry }
        let attributes = node.attributes
        let entry = (
            Accessibility.names(attributes["rotor"]),
            RotorEntry(id: node.id, label: attributes["aria-label"]?.string ?? Accessibility.label(of: node))
        )
        entries[node.id] = entry
        return entry
    }

    private func host(of entry: Node) -> Node {
        var current = entry
        while let parentID = current.parentID, let parent = node(parentID) {
            if Self.hosts.contains(parent.name) { return parent }
            ancestors.insert(parentID)
            current = parent
        }
        return current
    }

    private func rebuild() {
        isStale = false
        added = []
        ancestors = []
        var hosts: [Int: Node] = [:]
        for id in ids {
            guard let entry = node(id), !Self.hosts.contains(entry.name) else { continue }
            let host = host(of: entry)
            hosts[host.id] = host
        }
        rotors = [:]
        lastEntries = [:]
        for host in hosts.values {
            var ordered: Array<Node> = []
            gather(in: host, into: &ordered)
            var list: Array<Rotor> = []
            for entry in ordered { append(entry, to: &list) }
            rotors[host.id] = list
            lastEntries[host.id] = ordered.last
        }
    }

    private func gather(in parent: Node, into ordered: inout Array<Node>) {
        var childID = parent.firstID
        while let id = childID, let child = node(id) {
            if ids.contains(id), !Self.hosts.contains(child.name) { ordered.append(child) }
            if ancestors.contains(id) { gather(in: child, into: &ordered) }
            childID = child.nextID
        }
    }

    private func appendAdded() {
        let pending = added
        added = []
        for id in pending {
            guard let entry = node(id), !Self.hosts.contains(entry.name) else { continue }
            let host = host(of: entry)
            guard lastEntries[host.id].map({ follows(entry, $0) }) ?? true else {
                isStale = true
                return
            }
            var list = rotors.removeValue(forKey: host.id) ?? []
            append(entry, to: &list)
            rotors[host.id] = list
            lastEntries[host.id] = entry
        }
    }

    private func append(_ node: Node, to list: inout Array<Rotor>) {
        let entry = entry(node)
        for name in entry.names {
            if let index = list.firstIndex(where: { $0.name == name }) {
                list[index].entries.append(entry.entry)
            } else {
                list.append((name, [entry.entry]))
            }
        }
    }

    private func follows(_ entry: Node, _ last: Node) -> Bool {
        var path: [Int: Int?] = [:]
        var current: Node? = last
        var child: Int?
        while let ancestor = current {
            path.updateValue(child, forKey: ancestor.id)
            child = ancestor.id
            current = ancestor.parentID.flatMap(node)
        }
        var later: Int?
        current = entry
        while let ancestor = current {
            if let earlier = path[ancestor.id] {
                guard let later, let earlier else { return later != nil }
                var siblingID = node(earlier)?.nextID
                while let id = siblingID, id != later { siblingID = node(id)?.nextID }
                return siblingID != nil
            }
            later = ancestor.id
            current = ancestor.parentID.flatMap(node)
        }
        return false
    }
}
