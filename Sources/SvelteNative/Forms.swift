import Foundation

enum Forms {
    static func enclosing(_ node: Node, in store: NodeStore) -> Node? {
        var parentID = node.parentID
        while let id = parentID, let parent = store.node(id) {
            if parent.name == "form" { return parent }
            parentID = parent.parentID
        }
        return nil
    }

    static func element(id: String?, in roots: Array<Node>) -> Node? {
        guard let id else { return nil }
        for root in roots {
            if let found = find(id, in: root) { return found }
        }
        return nil
    }

    private static func find(_ id: String, in node: Node) -> Node? {
        if node.attributes["id"]?.string == id { return node }
        for child in node.children {
            if let found = find(id, in: child) { return found }
        }
        return nil
    }

    static func isInForm(_ node: Node, in store: NodeStore) -> Bool {
        enclosing(node, in: store) != nil
    }

    static func press(_ button: Node, in store: NodeStore, _ runtime: SvelteRuntime) {
        guard let form = enclosing(button, in: store) else { return }
        switch button.attributes["type"]?.string ?? "submit" {
        case "submit": submit(form, runtime)
        case "reset": runtime.dispatch(form.id, "reset")
        default: return
        }
    }

    static func submit(_ form: Node, _ runtime: SvelteRuntime) {
        if form.attributes["novalidate"]?.isTrue != true, let invalid = firstInvalid(in: form) {
            runtime.dispatch(invalid.control.id, "invalid", .string(invalid.message))
            runtime.focus(invalid.control)
            return
        }
        runtime.dispatch(form.id, "submit", .object(data(of: form)))
    }

    static func data(of form: Node) -> [String: JSONValue] {
        var values: [String: Array<JSONValue>] = [:]
        for control in controls(in: form) where !isDisabled(control) {
            guard let name = control.attributes["name"]?.string, !name.isEmpty else { continue }
            values[name, default: []].append(contentsOf: submitted(control))
        }
        return values.mapValues { $0.count == 1 ? $0[0] : .array($0) }
    }

    private static func submitted(_ control: Node) -> Array<JSONValue> {
        let attributes = control.attributes
        switch control.name {
        case "input" where ["checkbox", "radio"].contains(attributes["type"]?.string):
            guard attributes["checked"]?.isTrue == true else { return [] }
            return [attributes["value"] ?? .string("on")]
        case "select":
            if case let .array(values) = attributes["value"] { return values }
            return attributes["value"].map { [.string($0.string ?? "")] } ?? []
        default:
            return [.string(attributes["value"]?.string ?? "")]
        }
    }

    static func firstInvalid(in form: Node) -> (control: Node, message: String)? {
        let all = controls(in: form)
        for control in all where !isDisabled(control) {
            if let message = problem(of: control, among: all) { return (control, message) }
        }
        return nil
    }

    static func controls(in node: Node) -> Array<Node> {
        node.children.flatMap { child -> Array<Node> in
            guard child.kind == .element else { return [] }
            let own = ["input", "select", "textarea"].contains(child.name) ? [child] : []
            return own + controls(in: child)
        }
    }

    private static func isDisabled(_ control: Node) -> Bool {
        control.attributes["disabled"]?.isTrue == true
    }

    private static func problem(of control: Node, among all: Array<Node>) -> String? {
        let attributes = control.attributes
        let value = attributes["value"] ?? .null
        let text = value.string ?? ""
        let isEmpty = value == .null || text.isEmpty
        let required = attributes["required"]?.isTrue == true
        switch control.name {
        case "select":
            return required && isEmpty ? missing : nil
        case "textarea":
            return textProblem(text, attributes, required: required)
        default:
            switch attributes["type"]?.string {
            case "checkbox":
                return required && attributes["checked"]?.isTrue != true ? "Check this box if you want to continue." : nil
            case "radio":
                guard required else { return nil }
                let group = all.filter { $0.attributes["type"]?.string == "radio" && $0.attributes["name"] == attributes["name"] }
                return group.contains { $0.attributes["checked"]?.isTrue == true } ? nil : "Select one of these options."
            case "number", "range":
                return control.isBadInput ? badInput : numberProblem(value, attributes, required: required)
            case "email", "url", "text", "search", "tel", "password", nil:
                return textProblem(text, attributes, required: required, type: attributes["type"]?.string)
            case "color":
                return nil
            default:
                return dateProblem(text, attributes, required: required)
            }
        }
    }

    private static let missing = "Please fill out this field."

    private static func textProblem(
        _ text: String, _ attributes: [String: JSONValue], required: Bool, type: String? = nil
    ) -> String? {
        if required, text.isEmpty { return missing }
        if text.isEmpty { return nil }
        if let minimum = attributes["minlength"]?.number, Double(text.count) < minimum {
            return "Use at least \(Int(minimum)) characters."
        }
        if let maximum = attributes["maxlength"]?.number, Double(text.count) > maximum {
            return "Use no more than \(Int(maximum)) characters."
        }
        if let pattern = attributes["pattern"]?.string, !matches("^(?:\(pattern))$", text) {
            return "Match the requested format."
        }
        switch type {
        case "email" where !matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", text):
            return "Enter an email address."
        case "url" where URL(string: text)?.scheme == nil:
            return "Enter a URL."
        default:
            return nil
        }
    }

    private static let badInput = "Enter a valid number."

    private static func numberProblem(_ value: JSONValue, _ attributes: [String: JSONValue], required: Bool) -> String? {
        guard let number = value.number else { return required ? missing : nil }
        if let minimum = attributes["min"]?.number, number < minimum { return "Value must be \(minimum) or more." }
        if let maximum = attributes["max"]?.number, number > maximum { return "Value must be \(maximum) or less." }
        return nil
    }

    private static func dateProblem(_ text: String, _ attributes: [String: JSONValue], required: Bool) -> String? {
        if text.isEmpty { return required ? missing : nil }
        if let minimum = attributes["min"]?.string, text < minimum { return "Value must be \(minimum) or later." }
        if let maximum = attributes["max"]?.string, text > maximum { return "Value must be \(maximum) or earlier." }
        return nil
    }

    private static func matches(_ pattern: String, _ text: String) -> Bool {
        text.range(of: pattern, options: .regularExpression) != nil
    }
}
