import SwiftUI

enum Inputs {
    static func role(_ name: String?) -> ButtonRole? {
        switch name {
        case "destructive": return .destructive
        case "cancel": return .cancel
        case "confirm", "close":
            if #available(iOS 26, macOS 26, visionOS 26, *) { return name == "confirm" ? .confirm : .close }
            return nil
        default: return nil
        }
    }

    static func controlSize(_ name: String?) -> ControlSize? {
        switch name {
        case "mini": .mini
        case "small": .small
        case "regular": .regular
        case "large": .large
        case "extraLarge": .extraLarge
        default: nil
        }
    }

    static func borderShape(_ value: JSONValue?) -> ButtonBorderShape? {
        switch value {
        case let .number(radius): .roundedRectangle(radius: max(radius, 0))
        case .string("automatic"): .automatic
        case .string("capsule"): .capsule
        case .string("roundedRectangle"): .roundedRectangle
        case .string("circle"): .circle
        default: nil
        }
    }

    static func submitLabel(_ name: String?) -> SubmitLabel? {
        switch name {
        case "done": .done
        case "go": .go
        case "send": .send
        case "join": .join
        case "route": .route
        case "search": .search
        case "return": .return
        case "next": .next
        case "continue": .continue
        default: nil
        }
    }

    static func lineLimit(_ value: JSONValue?) -> ClosedRange<Int>? {
        let bounds: Array<Double> =
            switch value {
            case let .number(lines): [1, lines]
            case let .array(items) where items.count == 2: items.compactMap(\.number)
            default: []
            }
        guard bounds.count == 2, bounds[0] >= 1, bounds[1] >= 1 else { return nil }
        return Int(bounds[0])...max(Int(bounds[0]), Int(bounds[1]))
    }

    #if os(iOS) || os(visionOS)
        static func keyboardType(_ name: String?) -> UIKeyboardType? {
            switch name {
            case "default": .default
            case "ascii": .asciiCapable
            case "numbersAndPunctuation": .numbersAndPunctuation
            case "url": .URL
            case "number": .numberPad
            case "phone": .phonePad
            case "namePhone": .namePhonePad
            case "email": .emailAddress
            case "decimal": .decimalPad
            case "twitter": .twitter
            case "webSearch": .webSearch
            case "asciiNumber": .asciiCapableNumberPad
            default: nil
            }
        }

        static func contentType(_ name: String?) -> UITextContentType? {
            switch name {
            case "name": .name
            case "givenName": .givenName
            case "middleName": .middleName
            case "familyName": .familyName
            case "nickname": .nickname
            case "jobTitle": .jobTitle
            case "organization": .organizationName
            case "email": .emailAddress
            case "phone": .telephoneNumber
            case "url": .URL
            case "username": .username
            case "password": .password
            case "newPassword": .newPassword
            case "oneTimeCode": .oneTimeCode
            case "streetAddress": .fullStreetAddress
            case "addressLine1": .streetAddressLine1
            case "addressLine2": .streetAddressLine2
            case "city": .addressCity
            case "state": .addressState
            case "postalCode": .postalCode
            case "country": .countryName
            case "creditCardNumber": .creditCardNumber
            case "location": .location
            case "birthdate": .birthdate
            default: nil
            }
        }

        static func autocapitalization(_ name: String?) -> TextInputAutocapitalization? {
            switch name {
            case "never": .never
            case "words": .words
            case "sentences": .sentences
            case "characters": .characters
            default: nil
            }
        }
    #endif
}

struct ButtonElement: View {
    let node: Node
    var labelFlow: Axis?
    @Environment(SvelteRuntime.self) private var runtime

    static func shapesLabel(_ node: Node) -> Bool {
        node.name == "btn" && (node.hasButtonFeedback || [nil, "borderless", "plain"].contains(node.attributes["variant"]?.string))
    }

    var body: some View {
        AnyView(button)
    }

    private var button: any View {
        let attributes = node.attributes
        let button = Button(role: Inputs.role(attributes["role"]?.string)) {
            runtime.dispatch(node.id, "click")
        } label: {
            AnyView(label)
        }
        var view = styled(button, pressed: ButtonFeedback(attributes["pressed"]), hovered: ButtonFeedback(attributes["hovered"]))
        if let shape = Inputs.borderShape(attributes["bordershape"]) { view = view.buttonBorderShape(shape) }
        view = view.buttonRepeatBehavior(attributes["repeat"]?.isTrue == true ? .enabled : .automatic)
        if let shortcut = Keys.shortcut(attributes["shortcut"]) { view = view.keyboardShortcut(shortcut) }
        return view
    }

    private var label: any View {
        guard Self.shapesLabel(node) else { return Children(node: node) }
        let shaped = AnyView(NodeShape.shaped(Children(node: node), node, node.modifiers.subtracting(.traits), nil, labelFlow))
        guard node.attributes["contentshape"] == nil else { return shaped }
        return shaped.contentShape(Rectangle())
    }

    private func styled(_ button: some View, pressed: ButtonFeedback?, hovered: ButtonFeedback?) -> any View {
        if node.hasButtonFeedback {
            return button.buttonStyle(FeedbackButtonStyle(pressed: pressed, hovered: hovered, labels: node.renderedChildren))
        }
        switch node.attributes["variant"]?.string {
        case "automatic": return button
        case "plain": return button.buttonStyle(.plain)
        case "bordered": return button.buttonStyle(.bordered)
        case "prominent": return button.buttonStyle(.borderedProminent)
        case "glass":
            #if !os(visionOS)
                if #available(iOS 26, macOS 26, *) { return button.buttonStyle(.glass) }
            #endif
            return button.buttonStyle(.bordered)
        case "glassProminent":
            #if !os(visionOS)
                if #available(iOS 26, macOS 26, *) { return button.buttonStyle(.glassProminent) }
            #endif
            return button.buttonStyle(.borderedProminent)
        default: return button.buttonStyle(.borderless)
        }
    }
}

struct ToggleElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let toggle = Toggle(
            isOn: Binding {
                node.attributes["checked"]?.isTrue ?? false
            } set: { value in
                runtime.edit(node, "checked", to: .bool(value), event: "change")
            }
        ) {
            Children(node: node)
        }
        AnyView(Self.styled(toggle, node.attributes["variant"]?.string))
    }

    private static func styled(_ toggle: some View, _ variant: String?) -> any View {
        switch variant {
        case "switch": toggle.toggleStyle(.switch)
        case "button": toggle.toggleStyle(.button)
        #if os(macOS)
            case "checkbox": toggle.toggleStyle(.checkbox)
        #endif
        default: toggle
        }
    }
}

struct TextInputControl: View {
    let node: Node

    var body: some View {
        ControlledText(node: node, submits: .text) { AnyView(input($0)) }
            .modifier(Focusable(node: node))
    }

    private func input(_ text: Binding<String>) -> any View {
        let field: any View =
            node.name == "securefield"
            ? Self.styled(SecureField(placeholder, text: text, prompt: prompt), node.attributes["variant"]?.string)
            : ControlledSelection(node: node, text: text) { AnyView(self.field(text, $0)) }
        return TextInputTraits.applied(to: field, node.attributes, typed: node.modifiers.contains(.inputTraits))
    }

    private func field(_ text: Binding<String>, _ selection: Binding<TextSelection?>) -> any View {
        let attributes = node.attributes
        if node.name == "texteditor" {
            var editor: any View = TextEditor(text: text, selection: selection)
            if let visibility = Bars.visibility(attributes["scrollcontentbackground"]) {
                editor = editor.scrollContentBackground(visibility)
            }
            return editor
        }
        guard attributes["axis"]?.string == "vertical" else {
            return Self.styled(TextField(placeholder, text: text, selection: selection, prompt: prompt), attributes["variant"]?.string)
        }
        var field: any View = TextField(placeholder, text: text, selection: selection, prompt: prompt, axis: .vertical)
        if let lines = Inputs.lineLimit(attributes["lines"]) { field = field.lineLimit(lines) }
        return Self.styled(field, attributes["variant"]?.string)
    }

    static func styled(_ field: some View, _ variant: String?) -> any View {
        switch variant {
        case "plain": field.textFieldStyle(.plain)
        case "roundedBorder": field.textFieldStyle(.roundedBorder)
        default: field
        }
    }

    private var placeholder: String {
        node.attributes["placeholder"]?.string ?? ""
    }

    private var prompt: Text {
        let text = Text(placeholder)
        guard let color = Palette.style(node.attributes["placeholdercolor"]) else { return text }
        return text.foregroundStyle(color)
    }
}

struct ControlledSelection<Content: View>: View {
    let node: Node
    let text: Binding<String>
    let content: (Binding<TextSelection?>) -> Content
    @Environment(SvelteRuntime.self) private var runtime
    @State private var selection: TextSelection?
    @State private var written: JSONValue?

    var body: some View {
        content($selection)
            .onChange(of: node.attributes["selection"], initial: true) {
                DispatchQueue.main.async { select(node.attributes["selection"]) }
            }
            .onChange(of: selection) { _, selection in
                guard let range = TextRanges.payload(selection, in: text.wrappedValue), range != node.attributes["selection"] else {
                    return
                }
                written = range
                if node.listens(to: "selectionchange") {
                    runtime.edit(node, "selection", to: range, event: "selectionchange")
                } else {
                    node.setOwnAttribute("selection", range)
                }
            }
    }

    private func select(_ value: JSONValue?) {
        guard let value, value != written, value != TextRanges.payload(selection, in: text.wrappedValue) else { return }
        written = nil
        selection = TextRanges.selection(value, in: text.wrappedValue)
    }
}

struct ControlledText<Content: View>: View {
    let node: Node
    let submits: SubmitTriggers
    let content: (Binding<String>) -> Content
    @Environment(SvelteRuntime.self) private var runtime
    @State private var text: String
    @State private var pending: Task<Void, Never>?
    @State private var isComposing = false
    @State private var sentBeforeChange: String?
    @State private var written: String?

    init(node: Node, submits: SubmitTriggers, @ViewBuilder content: @escaping (Binding<String>) -> Content) {
        self.node = node
        self.submits = submits
        self.content = content
        _text = State(initialValue: node.attributes["value"]?.string ?? "")
    }

    var body: some View {
        content($text)
            .onSubmit(of: submits, submit)
            .onReceive(NotificationCenter.default.publisher(for: Composition.fieldChange)) { composed($0) }
            .onReceive(NotificationCenter.default.publisher(for: Composition.editorChange)) { composed($0) }
            .onChange(of: text) { _, typed in
                let isSent = typed == sentBeforeChange
                sentBeforeChange = nil
                guard !isSent, typed != node.attributes["value"]?.string else { return }
                write(typed)
                if !isComposing { send(typed) }
            }
            .onChange(of: node.attributes["value"]?.string) {
                guard let value = node.attributes["value"]?.string, value != text, value != written else { return }
                if runtime.inputs.isStaleEcho(value, of: node.id) {
                    write(text)
                    return
                }
                pending?.cancel()
                runtime.inputs.discard(node.id)
                adopt(value)
            }
            .onDisappear {
                pending?.cancel()
                if isComposing {
                    isComposing = false
                    runtime.deferInput(node.id, text)
                }
                runtime.flushInput(node.id)
                runtime.inputs.forget(node.id)
            }
    }

    private func submit() {
        if !isComposing, text != node.attributes["value"]?.string {
            write(text)
            pending?.cancel()
            runtime.deferInput(node.id, text)
            sentBeforeChange = text
        }
        runtime.submit(node.id)
    }

    private func composed(_ notification: Notification) {
        guard node.isFocused || isComposing, let state = Composition.state(of: notification),
            state.isComposing != isComposing
        else { return }
        isComposing = state.isComposing
        guard !state.isComposing else { return }
        write(state.text)
        send(state.text)
    }

    private func write(_ value: String) {
        written = value
        node.setOwnAttribute("value", .string(value))
    }

    private func adopt(_ value: String) {
        written = nil
        text = value
    }

    private func send(_ typed: String) {
        pending?.cancel()
        guard let delay = node.attributes["debounce"]?.number, delay > 0 else {
            runtime.sendInput(node.id, typed)
            settle(typed)
            return
        }
        runtime.deferInput(node.id, typed)
        pending = Task {
            try? await Task.sleep(for: .milliseconds(delay))
            guard !Task.isCancelled else { return }
            runtime.flushInput(node.id)
            settle(typed)
        }
    }

    private func settle(_ sent: String) {
        pending = nil
        guard text == sent, let settled = node.attributes["value"]?.string, settled != sent else { return }
        adopt(settled)
    }
}

private enum Composition {
    #if canImport(UIKit)
        static let fieldChange = UITextField.textDidChangeNotification
        static let editorChange = UITextView.textDidChangeNotification

        static func state(of notification: Notification) -> (isComposing: Bool, text: String)? {
            switch notification.object {
            case let field as UITextField: (field.markedTextRange != nil, field.text ?? "")
            case let editor as UITextView: (editor.markedTextRange != nil, editor.text ?? "")
            default: nil
            }
        }
    #else
        static let fieldChange = NSControl.textDidChangeNotification
        static let editorChange = NSText.didChangeNotification

        static func state(of notification: Notification) -> (isComposing: Bool, text: String)? {
            switch notification.object {
            case let field as NSTextField:
                let editor = field.currentEditor() as? NSTextView
                return (editor?.hasMarkedText() ?? false, editor?.string ?? field.stringValue)
            case let editor as NSTextView: return (editor.hasMarkedText(), editor.string)
            default: return nil
            }
        }
    #endif
}

struct FormattedFieldControl: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.locale) private var locale
    @FocusState private var isEditing: Bool
    @State private var draft = ""

    var body: some View {
        let attributes = node.attributes
        let format = FieldFormat(attributes["format"], locale: locale)
        let field = TextInputControl.styled(TextField(attributes["placeholder"]?.string ?? "", text: $draft), attributes["variant"]?.string)
        AnyView(TextInputTraits.applied(to: field, format.traits.merging(attributes) { $1 }, typed: true))
            .focused($isEditing)
            .onSubmit {
                commit(format)
                runtime.submit(node.id)
            }
            .onChange(of: isEditing) { _, editing in
                if !editing { commit(format) }
            }
            .onChange(of: [attributes["value"], attributes["format"]], initial: true) {
                draft = format.string(node.attributes["value"])
            }
            .modifier(Focusable(node: node))
    }

    private func commit(_ format: FieldFormat) {
        let current = node.attributes["value"]
        switch format.commit(draft) {
        case let .value(value):
            draft = format.string(value)
            if value != current { runtime.edit(node, "value", to: value, event: "input") }
        case .cleared:
            draft = ""
            if current != nil, current != .null { runtime.edit(node, "value", to: .null, event: "input") }
        case .rejected:
            let text = draft
            draft = format.string(current)
            runtime.dispatch(node.id, "reject", .string(text))
        }
    }
}

private enum TextInputTraits {
    static func applied(to content: any View, _ attributes: [String: JSONValue], typed: Bool) -> any View {
        var view = content
        #if os(iOS) || os(visionOS)
            if typed {
                view = view.keyboardType(Inputs.keyboardType(attributes["keyboard"]?.string) ?? .default)
                    .textContentType(Inputs.contentType(attributes["contenttype"]?.string))
                    .textInputAutocapitalization(Inputs.autocapitalization(attributes["autocapitalize"]?.string))
            }
        #endif
        if let autocorrect = attributes["autocorrect"] { view = view.autocorrectionDisabled(!autocorrect.isTrue) }
        if let label = Inputs.submitLabel(attributes["submitlabel"]?.string) { view = view.submitLabel(label) }
        return view
    }
}
