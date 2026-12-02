#if DEBUG
    import CoreGraphics
    import Foundation

    struct InspectorSource: Equatable {
        let file: String
        let line: Int
        let column: Int

        init?(_ location: String) {
            let parts = location.split(separator: ":", omittingEmptySubsequences: false)
            guard parts.count >= 3, let line = Int(parts[parts.count - 2]), let column = Int(parts[parts.count - 1]) else { return nil }
            let file = parts.dropLast(2).joined(separator: ":")
            guard !file.isEmpty else { return nil }
            self.file = file
            self.line = line
            self.column = column + 1
        }

        var json: JSONValue {
            ["file": .string(file), "line": JSONValue(line), "column": JSONValue(column)]
        }
    }

    enum InspectorTree {
        static func children(of node: Node) -> Array<Node> {
            let own = node.children.filter { child in
                switch child.kind {
                case .element: !Presenting.names.contains(child.name) && !offstage.contains(child.name) && !child.isRemoved
                case .text: !child.isBlank
                case .fragment: false
                }
            }
            return own + node.presented
        }

        static func flatten(_ nodes: Array<Node>) -> Array<Node> {
            nodes.flatMap { [$0] + flatten(children(of: $0)) }
        }

        static func label(of node: Node) -> String {
            if let label = node.attributes["a11ylabel"]?.string { return label }
            return Whitespace.normal.collapsed(Accessibility.label(of: node)).trimmingCharacters(in: .whitespaces)
        }

        static func text(of node: Node) -> String {
            guard node.kind == .text else { return Accessibility.label(of: node) }
            return Whitespace.normal.collapsed(node.text).trimmingCharacters(in: .whitespacesAndNewlines)
        }

        static func summary(of node: Node) -> JSONValue {
            .object(fields(of: node))
        }

        static func tree(of node: Node, depth: Int?) -> JSONValue {
            var fields = fields(of: node)
            fields["attributes"] = .object(node.attributes)
            let below = depth.map { $0 - 1 }
            let descends = below.map { $0 > 0 } ?? true
            fields["children"] = .array(descends ? children(of: node).map { tree(of: $0, depth: below) } : [])
            return .object(fields)
        }

        static func compact(of node: Node, depth: Int?, offstage hidden: Set<Int> = []) -> Array<JSONValue> {
            let attributes = node.attributes
            guard !node.isRemoved, attributes["hidden"]?.isTrue != true else { return [] }
            if node.kind == .text {
                let words = text(of: node)
                return words.isEmpty ? [] : [["id": JSONValue(node.id), "text": .string(words)]]
            }
            if hidden.contains(node.id) {
                return [["id": JSONValue(node.id), "name": .string(node.name), "label": .string(label(of: node)), "selected": false]]
            }
            let below = depth.map { $0 - 1 }
            let descends = below.map { $0 > 0 } ?? true
            let skipped = hidden.union(unselectedTabs(of: node))
            let inner = descends ? children(of: node).flatMap { compact(of: $0, depth: below, offstage: skipped) } : []
            guard node.kind == .element, isNotable(node) else { return inner }
            var summary = fields(of: node)
            summary["kind"] = nil
            if isInteractive(node) { summary["interactive"] = true }
            if attributes["disabled"]?.isTrue == true { summary["disabled"] = true }
            if node.name == "toggle" { summary["checked"] = .bool(attributes["checked"].map { $0 != .bool(false) } ?? false) }
            if let value = attributes["value"], value != .null { summary["value"] = value }
            if !inner.isEmpty { summary["children"] = .array(inner) }
            return [.object(summary)]
        }

        private static func unselectedTabs(of node: Node) -> Set<Int> {
            guard node.name == "tabview" else { return [] }
            let tabs = Tabs.tabs(in: node.renderedChildren)
            let selection = node.attributes["selection"]
            let selected = tabs.first { Tabs.value(of: $0, in: tabs) == selection } ?? tabs.first
            return Set(tabs.filter { $0 !== selected }.map(\.id))
        }

        static func rectangle(_ rect: CGRect) -> JSONValue {
            ["x": JSONValue(rect.minX), "y": JSONValue(rect.minY), "width": JSONValue(rect.width), "height": JSONValue(rect.height)]
        }

        private static func fields(of node: Node) -> [String: JSONValue] {
            let attributes = node.attributes
            var fields: [String: JSONValue] = ["id": JSONValue(node.id), "name": .string(node.name), "kind": .string(kind(of: node))]
            if node.kind == .text { fields["text"] = .string(node.text) }
            let accessible = label(of: node)
            if !accessible.isEmpty, accessible.count <= 120 { fields["label"] = .string(accessible) }
            if let testid = attributes["testid"]?.string { fields["testid"] = .string(testid) }
            if let frame = node.frame { fields["frame"] = rectangle(frame) }
            if let source = attributes["data-loc"]?.string.flatMap({ InspectorSource($0) }) { fields["source"] = source.json }
            return fields
        }

        private static let controls: Set<String> = [
            "btn", "linkview", "navlink", "toggle", "picker", "slider", "stepper", "datepicker", "multidatepicker", "colorpicker",
            "menuview", "sharelink", "editbutton",
        ]

        private static let offstage: Set<String> = ["contextmenu", "swipeactions", "dragpreview", "a11yrepresentation"]

        private static let gestures = ["click", "tap", "longpress", "drag", "change", "input", "submit"]

        private static func isInteractive(_ node: Node) -> Bool {
            controls.contains(node.name) || Keys.inputs.contains(node.name) || gestures.contains(where: node.listens(to:))
        }

        private static func isNotable(_ node: Node) -> Bool {
            let attributes = node.attributes
            return isInteractive(node) || attributes["testid"] != nil || attributes["a11ylabel"] != nil
                || Presenting.names.contains(node.name) || ["img", "imageview", "sfsymbol"].contains(node.name)
        }

        private static func kind(of node: Node) -> String {
            switch node.kind {
            case .fragment: "fragment"
            case .element: "element"
            case .text: "text"
            }
        }
    }
#endif
