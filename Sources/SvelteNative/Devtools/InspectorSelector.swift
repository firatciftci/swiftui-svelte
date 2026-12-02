#if DEBUG
    import Foundation

    struct InspectorSelector: Decodable, Equatable {
        let id: Int?
        let testid: String?
        let label: String?
        let text: String?
        let name: String?
        let index: Int?

        func matches(_ node: Node) -> Bool {
            let attributes = node.attributes
            return (id == nil || id == node.id)
                && (testid == nil || attributes["testid"]?.string == testid)
                && (label == nil || InspectorTree.label(of: node) == label)
                && (name == nil || node.name == name)
                && (text == nil || InspectorTree.text(of: node) == text)
        }

        func found(in roots: Array<Node>, all: Bool) throws(InspectorError) -> Array<Node> {
            let matches = collect(roots)
            if all { return matches }
            if let index { return matches.indices.contains(index) ? [matches[index]] : [] }
            guard matches.count < 2 else {
                throw .ambiguous("\(matches.count) nodes match the selector. Pass index to choose one.")
            }
            return matches
        }

        func resolve(in roots: Array<Node>) throws(InspectorError) -> Node {
            guard let node = try found(in: roots, all: false).first else {
                throw .notFound("No node matches the selector.")
            }
            return node
        }

        private var isDerived: Bool { text != nil || label != nil }

        private func collect(_ nodes: Array<Node>) -> Array<Node> {
            nodes.flatMap { node -> Array<Node> in
                guard node.kind != .fragment else { return collect(InspectorTree.children(of: node)) }
                let inside = collect(InspectorTree.children(of: node))
                guard matches(node) else { return inside }
                if isDerived { return inside.isEmpty ? [node] : inside }
                return [node] + inside
            }
        }
    }
#endif
