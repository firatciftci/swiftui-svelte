#if DEBUG
    import CoreGraphics
    import Foundation

    struct InspectableElement {
        let frame: CGRect
        let label: String
        let identifier: String?
        let isEnabled: Bool
        let isReachable: Bool
        let activate: () -> Bool
    }

    struct TextInput {
        let isEnabled: Bool
        let isReachable: Bool
        let focus: () -> Bool
        let insert: (String) -> Void
        let deleteBackward: () -> Void
    }

    @MainActor protocol InputSurface {
        var bounds: CGRect { get }
        func settle() async
        func elements(probing point: CGPoint?) -> Array<InspectableElement>
        func textInput(covering frame: CGRect?, placeholder: String?) -> TextInput?
        func focusedInput() -> TextInput?
    }

    enum InspectorTarget {
        static func check(_ node: Node, ancestors: Array<Node>) throws(InspectorError) {
            let chain = [node] + ancestors
            if chain.contains(where: { $0.attributes["disabled"]?.isTrue == true }) {
                throw .disabled("\(describe(node)) is disabled, so a user can't act on it.")
            }
            let isInert = chain.contains { candidate in
                let attributes = candidate.attributes
                return attributes["inert"]?.isTrue == true || attributes["hidden"]?.isTrue == true
                    || attributes["hittestable"]?.isTrue == false || candidate.isRemoved
            }
            if isInert { throw .inert("\(describe(node)) is hidden or doesn't take touches, so a user can't act on it.") }
        }

        static func checkModal(_ node: Node, ancestors: Array<Node>, among nodes: Array<Node>) throws(InspectorError) {
            guard let modal = nodes.last(where: isModal), modal !== node, !ancestors.contains(where: { $0 === modal }) else { return }
            throw .covered("\(describe(node)) is covered by \(describe(modal)), so a tap would land there.")
        }

        private static func isModal(_ node: Node) -> Bool {
            guard !node.isRemoved else { return false }
            switch node.name {
            case "alert", "confirmationdialog", "fullscreencover": return true
            case "sheet": return node.attributes["backgroundinteraction"] == nil
            default: return false
            }
        }

        static func element(
            for frame: CGRect, of node: Node, among elements: Array<InspectableElement>, in bounds: CGRect
        ) throws(InspectorError) -> InspectableElement? {
            let point = CGPoint(x: frame.midX, y: frame.midY)
            guard bounds.contains(point) else {
                throw .offscreen("\(describe(node)) is off screen at \(Int(point.x)), \(Int(point.y)). Scroll it into view first.")
            }
            let atPoint = elements.filter { $0.frame.contains(point) }
            let top = smallest(atPoint.filter(\.isReachable))
            let own = smallest(atPoint.filter { isRelated($0.frame, frame) })
            if let own, !own.isReachable {
                throw .covered("\(describe(node)) is covered by \(name(of: top)), so a tap would land there.")
            }
            guard let top else { return nil }
            guard isRelated(top.frame, frame) else {
                throw .covered("\(describe(node)) is covered by \(name(of: top)), so a tap would land there.")
            }
            guard top.isEnabled else { throw .disabled("\(describe(node)) is disabled, so a user can't act on it.") }
            return top
        }

        static func element(labeled label: String?, identifier: String?, among elements: Array<InspectableElement>) -> InspectableElement? {
            elements.first { element in
                element.isReachable
                    && ((label != nil && element.label == label) || (identifier != nil && element.identifier == identifier))
            }
        }

        static func describe(_ node: Node) -> String {
            let label = InspectorTree.label(of: node)
            let name = node.name.isEmpty ? "Node \(node.id)" : "\(node.name) \(node.id)"
            return label.isEmpty || label.count > 60 ? name : "\(name) (\"\(label)\")"
        }

        private static func name(of element: InspectableElement?) -> String {
            guard let element, !element.label.isEmpty else { return "a view without an accessibility label" }
            return "\"\(element.label)\""
        }

        private static func smallest(_ elements: Array<InspectableElement>) -> InspectableElement? {
            var best: InspectableElement?
            for element in elements where best.map({ area(element.frame) < area($0.frame) }) ?? true {
                best = element
            }
            return best
        }

        private static func area(_ rect: CGRect) -> CGFloat {
            rect.width * rect.height
        }

        private static func isRelated(_ first: CGRect, _ second: CGRect) -> Bool {
            first.insetBy(dx: -1, dy: -1).contains(second) || second.insetBy(dx: -1, dy: -1).contains(first)
        }
    }
#endif
