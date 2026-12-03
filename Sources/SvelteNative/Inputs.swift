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

    static func enterKeyHint(_ name: String?) -> SubmitLabel? {
        switch name {
        case "enter": .return
        case "done": .done
        case "go": .go
        case "next": .next
        case "search": .search
        case "send": .send
        default: nil
        }
    }

    static func numberMode(min: Double?, step: JSONValue?, format: JSONValue?) -> String {
        if let min, min >= 0 {
            let isWhole = format == nil && (step?.number ?? (step?.string == "any" ? 0.5 : 1)).truncatingRemainder(dividingBy: 1) == 0
            return isWhole ? "numeric" : "decimal"
        }
        return "signed"
    }

    #if os(iOS) || os(visionOS)
        static func keyboardType(_ name: String?) -> UIKeyboardType? {
            switch name {
            case "text": .default
            case "signed": .numbersAndPunctuation
            case "numeric": .numberPad
            case "decimal": .decimalPad
            case "tel": .phonePad
            case "email": .emailAddress
            case "url": .URL
            case "search": .webSearch
            default: nil
            }
        }

        static func contentType(_ name: String?) -> UITextContentType? {
            switch name {
            case "name": .name
            case "given-name": .givenName
            case "additional-name": .middleName
            case "family-name": .familyName
            case "nickname": .nickname
            case "organization-title": .jobTitle
            case "organization": .organizationName
            case "email": .emailAddress
            case "tel": .telephoneNumber
            case "url": .URL
            case "username": .username
            case "current-password": .password
            case "new-password": .newPassword
            case "one-time-code": .oneTimeCode
            case "street-address": .fullStreetAddress
            case "address-line1": .streetAddressLine1
            case "address-line2": .streetAddressLine2
            case "address-level2": .addressCity
            case "address-level1": .addressState
            case "postal-code": .postalCode
            case "country-name": .countryName
            case "cc-number": .creditCardNumber
            case "bday": .birthdate
            default: nil
            }
        }

        static func autocapitalization(_ name: String?) -> TextInputAutocapitalization? {
            switch name {
            case "none", "off": .never
            case "words": .words
            case "on", "sentences": .sentences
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
        node.name == "button" && (node.hasButtonFeedback || [nil, "borderless", "plain"].contains(node.attributes["variant"]?.string))
    }

    var body: some View {
        let attributes = node.attributes
        styled(
            Button(role: Inputs.role(attributes["role"]?.string)) {
                if Forms.isInForm(node, in: runtime.store) {
                    if !runtime.dispatchCancelable(node.id, "click") { Forms.press(node, in: runtime.store, runtime) }
                } else {
                    runtime.dispatch(node.id, "click")
                }
            } label: {
                label
            },
            pressed: ButtonFeedback(attributes["pressed"]),
            hovered: ButtonFeedback(attributes["hovered"])
        )
        .ifLet(Inputs.borderShape(attributes["bordershape"])) { $0.buttonBorderShape($1) }
        .buttonRepeatBehavior(attributes["repeat"]?.isTrue == true ? .enabled : .automatic)
        .ifLet(Keys.shortcut(attributes["shortcut"])) { $0.keyboardShortcut($1) }
    }

    @ViewBuilder private var label: some View {
        if Self.shapesLabel(node) {
            AnyView(NodeShape.shaped(Children(node: node), node, node.modifiers.subtracting(.traits), false, labelFlow))
                .ifLet(node.attributes["contentshape"] == nil ? Rectangle() : nil) { $0.contentShape($1) }
        } else {
            Children(node: node)
        }
    }

    @ViewBuilder private func styled(_ button: some View, pressed: ButtonFeedback?, hovered: ButtonFeedback?) -> some View {
        if node.hasButtonFeedback {
            button.buttonStyle(FeedbackButtonStyle(pressed: pressed, hovered: hovered, labels: node.renderedChildren))
        } else {
            switch node.attributes["variant"]?.string {
            case "automatic": button
            case "plain": button.buttonStyle(.plain)
            case "bordered": button.buttonStyle(.bordered)
            case "prominent": button.buttonStyle(.borderedProminent)
            case "glass":
                #if os(visionOS)
                    button.buttonStyle(.bordered)
                #else
                    if #available(iOS 26, macOS 26, *) {
                        button.buttonStyle(.glass)
                    } else {
                        button.buttonStyle(.bordered)
                    }
                #endif
            case "glassProminent":
                #if os(visionOS)
                    button.buttonStyle(.borderedProminent)
                #else
                    if #available(iOS 26, macOS 26, *) {
                        button.buttonStyle(.glassProminent)
                    } else {
                        button.buttonStyle(.borderedProminent)
                    }
                #endif
            default: button.buttonStyle(.borderless)
            }
        }
    }
}

struct CheckboxElement: View {
    let node: Node
    let labelNodes: Array<Node>
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let isOn = Binding {
            node.attributes["checked"]?.isTrue ?? false
        } set: { value in
            runtime.commit(node, "checked", to: .bool(value))
        }
        if node.attributes["switch"]?.isTrue == true {
            toggle(isOn).toggleStyle(.switch)
        } else {
            toggle(isOn)
        }
    }

    @ViewBuilder private func toggle(_ isOn: Binding<Bool>) -> some View {
        if labelNodes.isEmpty {
            Toggle(isOn: isOn) {}
        } else {
            Toggle(isOn: isOn) {
                Button {
                    isOn.wrappedValue.toggle()
                } label: {
                    NodeList(nodes: labelNodes).contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityRemoveTraits(.isButton)
            }
        }
    }
}

struct RadioElement: View {
    let node: Node
    let labelNodes: Array<Node>
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let isChecked = node.attributes["checked"]?.isTrue == true
        Button {
            runtime.commit(node, "checked", to: .bool(true))
        } label: {
            HStack {
                NodeList(nodes: labelNodes).foregroundStyle(Color.primary)
                Spacer()
                Image(systemName: "checkmark")
                    .fontWeight(.semibold)
                    .foregroundStyle(.tint)
                    .opacity(isChecked ? 1 : 0)
                    .accessibilityHidden(true)
            }
            .contentShape(.rect)
        }
        .accessibilityAddTraits(isChecked ? .isSelected : [])
    }
}

struct TextInputControl: View {
    let node: Node

    var body: some View {
        if node.attributes["readonly"]?.isTrue == true {
            ReadOnlyText(text: node.attributes["value"]?.string ?? "", placeholder: placeholder, isMultiline: node.name == "textarea")
                .modifier(Focusable(node: node))
        } else {
            editable.modifier(Focusable(node: node))
        }
    }

    private var editable: some View {
        ControlledText(node: node, submits: .text) { text in
            if node.name == "textarea" {
                ControlledSelection(node: node, text: text) { selection in
                    TextEditor(text: text, selection: selection)
                        .modifier(ScrollContentBackground(value: node.attributes["scrollcontentbackground"]))
                        .modifier(TextInputTraits(attributes: node.attributes))
                        .overlay(alignment: .topLeading) {
                            if text.wrappedValue.isEmpty, !placeholder.isEmpty {
                                editorPrompt
                                    .padding(.horizontal, 5)
                                    .padding(.vertical, 8)
                                    .allowsHitTesting(false)
                                    .accessibilityHidden(true)
                            }
                        }
                }
            } else if node.attributes["type"]?.string == "password" {
                SecureField(placeholder, text: text)
                    .modifier(FieldStyle(variant: node.attributes["variant"]?.string))
                    .modifier(TextInputTraits(attributes: node.attributes))
            } else {
                ControlledSelection(node: node, text: text) { selection in
                    TextField(placeholder, text: text, selection: selection, prompt: prompt)
                        .modifier(FieldStyle(variant: node.attributes["variant"]?.string))
                        .modifier(TextInputTraits(attributes: node.attributes))
                }
            }
        }
    }

    private var placeholder: String {
        node.attributes["placeholder"]?.string ?? ""
    }

    @ViewBuilder private var editorPrompt: some View {
        if let color = Palette.style(node.attributes["placeholdercolor"]) {
            Text(placeholder).foregroundStyle(color)
        } else {
            Text(placeholder).foregroundStyle(.placeholder)
        }
    }

    private var prompt: Text {
        let text = Text(placeholder)
        guard let color = Palette.style(node.attributes["placeholdercolor"]) else { return text }
        return text.foregroundStyle(color)
    }
}

struct NumberInputControl: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.locale) private var locale
    @FocusState private var isEditing: Bool
    @State private var draft = ""

    var body: some View {
        let attributes = node.attributes
        let format = NumberField(locale: locale, format: attributes["format"])
        if attributes["readonly"]?.isTrue == true {
            ReadOnlyText(text: format.string(attributes["value"]), placeholder: attributes["placeholder"]?.string ?? "", isMultiline: false)
                .modifier(Focusable(node: node))
        } else {
            editable(format)
        }
    }

    private func editable(_ format: NumberField) -> some View {
        let attributes = node.attributes
        let lower = attributes["min"]?.number ?? -.infinity
        let mode = Inputs.numberMode(min: attributes["min"]?.number, step: attributes["step"], format: attributes["format"])
        return HStack {
            TextField(attributes["placeholder"]?.string ?? "", text: $draft)
                .modifier(TextInputTraits(attributes: ["inputmode": .string(mode)]))
                .focused($isEditing)
                .modifier(Focusable(node: node))
                .onSubmit {
                    commit(format)
                    runtime.submit(node.id)
                    if let form = Forms.enclosing(node, in: runtime.store) { Forms.submitImplicitly(form, runtime) }
                }
                .onChange(of: isEditing) { _, editing in
                    if !editing { commit(format) }
                }
                .onChange(of: attributes["value"], initial: true) {
                    draft = format.string(node.attributes["value"])
                }
            Stepper(
                value: Binding {
                    node.attributes["value"]?.number ?? (lower.isFinite ? lower : 0)
                } set: { value in
                    runtime.commit(node, "value", to: .number(value))
                },
                in: lower...max(lower, attributes["max"]?.number ?? .infinity),
                step: attributes["step"]?.number ?? 1
            ) {
                EmptyView()
            }
            .labelsHidden()
        }
    }

    private func commit(_ format: NumberField) {
        if let shown = format.apply(draft, to: node, runtime) { draft = shown }
    }
}

struct ReadOnlyText: View {
    let text: String
    let placeholder: String
    let isMultiline: Bool

    var body: some View {
        let content = Group {
            if text.isEmpty {
                Text(placeholder).foregroundStyle(.placeholder)
            } else {
                Text(text).textSelection(.enabled)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if isMultiline {
            ScrollView { content }
        } else {
            content.lineLimit(1)
        }
    }
}

private struct FieldStyle: ViewModifier {
    let variant: String?

    func body(content: Content) -> some View {
        switch variant {
        case "plain": content.textFieldStyle(.plain)
        case "roundedBorder": content.textFieldStyle(.roundedBorder)
        default: content
        }
    }
}

private struct TextInputTraits: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        content
            #if os(iOS) || os(visionOS)
                .keyboardType(Inputs.keyboardType(attributes["inputmode"]?.string ?? attributes["type"]?.string) ?? .default)
                .textContentType(Inputs.contentType(attributes["autocomplete"]?.string))
                .textInputAutocapitalization(Inputs.autocapitalization(attributes["autocapitalize"]?.string))
            #endif
            .ifLet(attributes["autocorrect"]?.string) { $0.autocorrectionDisabled($1 == "off") }
            .ifLet(Inputs.enterKeyHint(attributes["enterkeyhint"]?.string) ?? (attributes["type"]?.string == "search" ? .search : nil)) {
                $0.submitLabel($1)
            }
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
    @State private var committed: String
    @FocusState private var isFocused: Bool

    init(node: Node, submits: SubmitTriggers, @ViewBuilder content: @escaping (Binding<String>) -> Content) {
        self.node = node
        self.submits = submits
        self.content = content
        let value = node.attributes["value"]?.string ?? ""
        _text = State(initialValue: value)
        _committed = State(initialValue: value)
    }

    var body: some View {
        content($text)
            .focused($isFocused)
            .onSubmit(of: submits, submit)
            .onChange(of: isFocused) { _, focused in
                guard !focused else { return }
                flush()
                change()
            }
            .onReceive(NotificationCenter.default.publisher(for: Composition.fieldChange)) { composed($0) }
            .onReceive(NotificationCenter.default.publisher(for: Composition.editorChange)) { composed($0) }
            .onChange(of: text) { _, typed in
                if !isComposing, let limit = node.attributes["maxlength"]?.integer, limit >= 0, typed.count > limit {
                    text = String(typed.prefix(limit))
                    return
                }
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
                let isClean = text == committed
                adopt(value)
                if isClean { committed = value }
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
        flush()
        runtime.submit(node.id)
        change()
        if let form = Forms.enclosing(node, in: runtime.store) { Forms.submitImplicitly(form, runtime) }
    }

    private func flush() {
        guard !isComposing, text != node.attributes["value"]?.string else { return }
        write(text)
        pending?.cancel()
        runtime.deferInput(node.id, text)
        sentBeforeChange = text
    }

    private func change() {
        guard text != committed else { return }
        committed = text
        runtime.dispatch(node.id, "change", .string(text), waits: true)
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
