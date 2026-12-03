import Foundation

enum Forms {
    private static let controlNames: Set<String> = ["input", "select", "textarea"]
    private static let blocksImplicitSubmission: Set<String> = [
        "text", "search", "url", "tel", "email", "password", "date", "month", "week", "time", "datetime-local", "number",
    ]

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
        press(button, of: form, runtime)
    }

    static func press(_ button: Node, of form: Node, _ runtime: SvelteRuntime) {
        switch button.attributes["type"]?.string ?? "submit" {
        case "submit": submit(form, runtime)
        case "reset": runtime.dispatch(form.id, "reset")
        default: return
        }
    }

    static func submitImplicitly(_ form: Node, _ runtime: SvelteRuntime) {
        guard let submission = implicitSubmission(of: form) else { return }
        if case let .press(button) = submission, runtime.dispatchCancelable(button, "click") { return }
        submit(form, runtime)
    }

    enum ImplicitSubmission: Equatable {
        case press(Int)
        case submit
    }

    static func implicitSubmission(of form: Node) -> ImplicitSubmission? {
        if let button = defaultButton(in: form, isDisabled: false) {
            return button.isDisabled ? nil : .press(button.node.id)
        }
        let blocking = enabledControls(in: form).filter {
            $0.name == "input" && blocksImplicitSubmission.contains($0.attributes["type"]?.string ?? "text")
        }
        return blocking.count > 1 ? nil : .submit
    }

    private static func defaultButton(in node: Node, isDisabled: Bool) -> (node: Node, isDisabled: Bool)? {
        for child in node.children where child.kind == .element {
            let disabled = isDisabled || child.attributes["disabled"]?.isTrue == true
            if child.name == "button" {
                if (child.attributes["type"]?.string ?? "submit") == "submit" { return (child, disabled) }
            } else if let found = defaultButton(in: child, isDisabled: child.name == "fieldset" ? disabled : isDisabled) {
                return found
            }
        }
        return nil
    }

    static func submit(_ form: Node, _ runtime: SvelteRuntime) {
        if form.attributes["novalidate"]?.isTrue != true, let invalid = firstInvalid(in: form) {
            if !runtime.dispatchCancelable(invalid.control.id, "invalid", .string(invalid.message)) {
                runtime.focus(invalid.control)
            }
            return
        }
        runtime.dispatch(form.id, "submit", .object(data(of: form)))
    }

    static func data(of form: Node) -> [String: JSONValue] {
        var values: [String: Array<JSONValue>] = [:]
        for control in enabledControls(in: form) {
            guard let name = control.attributes["name"]?.string, !name.isEmpty else { continue }
            let entries = submitted(control)
            if !entries.isEmpty { values[name, default: []].append(contentsOf: entries) }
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
            let selection = Choices.selection(of: control)
            if case let .array(values) = selection { return values.map { .string(text(of: $0)) } }
            return selection == .null ? [] : [.string(text(of: selection))]
        default:
            return [.string(text(of: attributes["value"] ?? .null))]
        }
    }

    private static func text(of value: JSONValue) -> String {
        value.string ?? value.number.map(plain) ?? ""
    }

    private static func plain(_ number: Double) -> String {
        number.rounded() == number && abs(number) < 1e15 ? String(Int64(number)) : String(number)
    }

    static func firstInvalid(in form: Node, locale: Locale = .current) -> (control: Node, message: String)? {
        let all = enabledControls(in: form)
        for control in all where !isReadOnly(control) {
            if let message = problem(of: control, among: all, locale: locale) { return (control, message) }
        }
        return nil
    }

    private static let unreadonlyTypes: Set<String> = [
        "hidden", "range", "color", "checkbox", "radio", "file", "submit", "image", "reset", "button",
    ]

    static func isReadOnly(_ control: Node) -> Bool {
        guard control.attributes["readonly"]?.isTrue == true else { return false }
        if control.name == "textarea" { return true }
        return control.name == "input" && !unreadonlyTypes.contains(control.attributes["type"]?.string?.lowercased() ?? "text")
    }

    static func enabledControls(in node: Node) -> Array<Node> {
        node.children.flatMap { child -> Array<Node> in
            guard child.kind == .element else { return [] }
            if controlNames.contains(child.name) {
                return child.attributes["disabled"]?.isTrue == true ? [] : [child]
            }
            if child.name == "fieldset", child.attributes["disabled"]?.isTrue == true {
                let legend = child.children.first { $0.kind == .element && $0.name == "legend" }
                return legend.map(enabledControls) ?? []
            }
            return enabledControls(in: child)
        }
    }

    private static func problem(of control: Node, among all: Array<Node>, locale: Locale) -> String? {
        let attributes = control.attributes
        let value = control.name == "select" ? Choices.selection(of: control) : attributes["value"] ?? .null
        let text = value.string ?? ""
        let isEmpty =
            switch value {
            case .null: true
            case let .array(items): items.isEmpty
            case .number: false
            default: text.isEmpty
            }
        let required = attributes["required"]?.isTrue == true
        switch control.name {
        case "select":
            return required && isEmpty ? Messages.missing : nil
        case "textarea":
            return textProblem(text, attributes, required: required)
        default:
            switch attributes["type"]?.string {
            case "checkbox":
                return required && attributes["checked"]?.isTrue != true ? Messages.unchecked : nil
            case "radio":
                guard required else { return nil }
                let group = all.filter { $0.attributes["type"]?.string == "radio" && $0.attributes["name"] == attributes["name"] }
                return group.contains { $0.attributes["checked"]?.isTrue == true } ? nil : Messages.unselected
            case "number", "range":
                return control.isBadInput ? Messages.badNumber : numberProblem(value, attributes, required: required, locale: locale)
            case "email", "url", "text", "search", "tel", "password", nil:
                return textProblem(text, attributes, required: required, type: attributes["type"]?.string)
            case "color":
                return nil
            case "file":
                return required && FileInput.names(of: control).isEmpty ? Messages.noFile : nil
            case let type:
                return dateProblem(text, attributes, type: type ?? "date", required: required, locale: locale)
            }
        }
    }

    private static func textProblem(
        _ text: String, _ attributes: [String: JSONValue], required: Bool, type: String? = nil
    ) -> String? {
        if required, text.isEmpty { return Messages.missing }
        if text.isEmpty { return nil }
        if let minimum = attributes["minlength"]?.integer, text.utf16.count < minimum { return Messages.tooShort(minimum) }
        if let maximum = attributes["maxlength"]?.integer, text.utf16.count > maximum { return Messages.tooLong(maximum) }
        if let pattern = attributes["pattern"]?.string, !matches("^(?:\(pattern))$", text) { return Messages.patternMismatch }
        switch type {
        case "email" where !matches(emailPattern, text): return Messages.email
        case "url" where URL(string: text)?.scheme == nil: return Messages.url
        default: return nil
        }
    }

    private static func numberProblem(
        _ value: JSONValue, _ attributes: [String: JSONValue], required: Bool, locale: Locale
    ) -> String? {
        guard let number = value.number else { return required ? Messages.missing : nil }
        if let minimum = attributes["min"]?.number, number < minimum {
            return Messages.underflow(minimum.formatted(.number.locale(locale)))
        }
        if let maximum = attributes["max"]?.number, number > maximum {
            return Messages.overflow(maximum.formatted(.number.locale(locale)))
        }
        return nil
    }

    private static func dateProblem(
        _ text: String, _ attributes: [String: JSONValue], type: String, required: Bool, locale: Locale
    ) -> String? {
        if text.isEmpty { return required ? Messages.missing : nil }
        guard let date = DateInputs.date(text, type: type) else { return nil }
        if let minimum = attributes["min"]?.string, let lower = DateInputs.date(minimum, type: type), date < lower {
            return Messages.earliest(DateInputs.formatted(lower, type: type, locale: locale))
        }
        if let maximum = attributes["max"]?.string, let upper = DateInputs.date(maximum, type: type), date > upper {
            return Messages.latest(DateInputs.formatted(upper, type: type, locale: locale))
        }
        return nil
    }

    private static let emailPattern =
        #"^[a-zA-Z0-9_.!#$%&'*+/=?^`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$"#

    private static func matches(_ pattern: String, _ text: String) -> Bool {
        text.range(of: pattern, options: .regularExpression) != nil
    }
}

enum Messages {
    static var missing: String { String(localized: "Fill out this field.", bundle: .module) }
    static var unchecked: String { String(localized: "Check this box to continue.", bundle: .module) }
    static var unselected: String { String(localized: "Select one of these options.", bundle: .module) }
    static var badNumber: String { String(localized: "Enter a number.", bundle: .module) }
    static var patternMismatch: String { String(localized: "Match the requested format.", bundle: .module) }
    static var email: String { String(localized: "Enter an email address.", bundle: .module) }
    static var url: String { String(localized: "Enter a URL.", bundle: .module) }
    static var noFile: String { String(localized: "Select a file.", bundle: .module) }

    static func tooShort(_ count: Int) -> String {
        String(localized: "Use at least \(count) characters.", bundle: .module)
    }

    static func tooLong(_ count: Int) -> String {
        String(localized: "Use no more than \(count) characters.", bundle: .module)
    }

    static func underflow(_ minimum: String) -> String {
        String(localized: "Enter \(minimum) or more.", bundle: .module)
    }

    static func overflow(_ maximum: String) -> String {
        String(localized: "Enter \(maximum) or less.", bundle: .module)
    }

    static func earliest(_ minimum: String) -> String {
        String(localized: "Enter \(minimum) or later.", bundle: .module)
    }

    static func latest(_ maximum: String) -> String {
        String(localized: "Enter \(maximum) or earlier.", bundle: .module)
    }
}
