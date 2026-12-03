import SwiftUI

@Observable
final class QueryContainer {
    @ObservationIgnored var width: CGFloat?
    @ObservationIgnored var placedWidth: CGFloat?
    var settledWidth: CGFloat?
}

nonisolated struct QueryContainers: Equatable, Sendable {
    private struct Entry: Equatable {
        let name: String
        let container: QueryContainer

        static func == (lhs: Self, rhs: Self) -> Bool {
            lhs.name == rhs.name && lhs.container === rhs.container
        }
    }

    private var entries: Array<Entry> = []
    var viewport: CGFloat?

    init(viewport: CGFloat? = nil) {
        self.viewport = viewport
    }

    func adding(_ name: String, _ container: QueryContainer) -> Self {
        var next = self
        next.entries.append(Entry(name: name, container: container))
        return next
    }

    @MainActor func width(named name: String, isSettled: Bool) -> CGFloat? {
        guard let entry = entries.last(where: { $0.name == name }) else { return name.isEmpty ? viewport : nil }
        return isSettled ? entry.container.settledWidth : entry.container.width
    }

    @MainActor func isRemoved(_ node: Node) -> Bool {
        let queries = BoxQuery.all(of: node)
        guard !queries.isEmpty else { return node.isRemoved }
        var display: Double?
        for query in queries where query.style.first == 1 {
            guard let isActive = query.isActive(in: self, isSettled: true) else { return false }
            if isActive, query.style.count > 1 { display = query.style[1] }
        }
        return display.map { $0 == 3 } ?? node.isRemoved
    }

    @MainActor func outcomes(of nodes: Array<Node>) -> Array<Bool?> {
        nodes.flatMap { node in BoxQuery.all(of: node).map { $0.isActive(in: self, isSettled: true) } }
    }
}

extension EnvironmentValues {
    @Entry var queryContainers = QueryContainers()
}

nonisolated struct BoxQuery: Equatable, Sendable {
    struct Condition: Equatable {
        let name: String
        let isMinimum: Bool
        let limit: CGFloat
    }

    let conditions: Array<Condition>
    let style: Array<Double>

    @MainActor static func all(of node: Node) -> Array<Self> {
        guard node.kind == .element, case let .array(values) = node.attributes["boxqueries"] else { return [] }
        return values.compactMap { value in
            guard case let .object(fields) = value, case let .array(when) = fields["when"],
                case let .array(style) = fields["style"]
            else { return nil }
            let conditions = when.compactMap { $0.string.flatMap(Condition.init) }
            guard conditions.count == when.count else { return nil }
            return Self(conditions: conditions, style: style.compactMap(\.number))
        }
    }

    @MainActor func isActive(in containers: QueryContainers, isSettled: Bool) -> Bool? {
        for condition in conditions {
            guard let width = containers.width(named: condition.name, isSettled: isSettled) else {
                if isSettled { return nil }
                return false
            }
            let snapped = (width * 64).rounded() / 64
            if (snapped >= condition.limit) != condition.isMinimum { return false }
        }
        return true
    }
}

extension BoxQuery.Condition {
    init?(_ text: String) {
        guard text.hasPrefix("container:") else { return nil }
        let rest = text.dropFirst("container:".count)
        guard let colon = rest.firstIndex(of: ":") else { return nil }
        let test = rest[rest.index(after: colon)...]
        let isMinimum = test.hasPrefix(">=")
        guard let limit = Double(test.dropFirst(isMinimum ? 2 : 1)) else { return nil }
        self.init(name: String(rest[..<colon]), isMinimum: isMinimum, limit: CGFloat(limit))
    }
}

nonisolated struct BoxSource: Equatable, Sendable {
    var base: Array<Double> = []
    var queries: Array<BoxQuery> = []

    @MainActor func resolved(in containers: QueryContainers) -> Array<Double> {
        guard !queries.isEmpty else { return base }
        var style = base
        for query in queries where query.isActive(in: containers, isSettled: false) == true {
            style += query.style
        }
        return style
    }
}

nonisolated struct QueryScope: Sendable {
    var containers = QueryContainers()
    var own: QueryContainer?
    var ownName = ""

    var inner: QueryContainers {
        guard let own else { return containers }
        return containers.adding(ownName, own)
    }
}
