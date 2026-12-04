import SwiftUI

enum Accessibility {
    static func names(_ value: JSONValue?) -> Array<String> {
        switch value {
        case let .string(name): name.isEmpty ? [] : [name]
        case let .array(values): values.compactMap(\.string).filter { !$0.isEmpty }
        default: []
        }
    }

    static func traits(_ value: JSONValue?) -> AccessibilityTraits? {
        let traits = names(value).compactMap(trait)
        guard !traits.isEmpty else { return nil }
        var union = AccessibilityTraits()
        for trait in traits { union.formUnion(trait) }
        return union
    }

    private static func trait(_ name: String) -> AccessibilityTraits? {
        switch name {
        case "staticText": .isStaticText
        case "summaryElement": .isSummaryElement
        case "updatesFrequently": .updatesFrequently
        case "playsSound": .playsSound
        case "startsMediaSession": .startsMediaSession
        case "keyboardKey": .isKeyboardKey
        case "allowsDirectInteraction": .allowsDirectInteraction
        case "causesPageTurn": .causesPageTurn
        default: nil
        }
    }

    static func traits(of attributes: [String: JSONValue]) -> AccessibilityTraits {
        var union = traits(attributes["ios:traits"]) ?? []
        if let trait = attributes["role"]?.string.flatMap(role) { union.formUnion(trait) }
        if attributes["aria-pressed"] != nil || attributes["aria-checked"] != nil { union.formUnion(.isToggle) }
        for name in ["aria-selected", "aria-pressed", "aria-checked"] where attributes[name]?.string == "true" {
            union.formUnion(.isSelected)
        }
        if attributes["aria-modal"]?.string == "true" { union.formUnion(.isModal) }
        return union
    }

    private static let roleTraits: AccessibilityTraits = [
        .isButton, .isLink, .isImage, .isHeader, .isSearchField, .isToggle, .isStaticText,
    ]
    private static let roles: Set<String> = ["button", "link", "img", "heading", "searchbox", "switch", "checkbox", "slider", "group"]
    private static let groupingRoles: Set<String> = ["group", "button", "link", "checkbox", "switch"]
    private static let containers = BoxElement.names.union(["vstack", "hstack"])

    static func replacedTraits(of attributes: [String: JSONValue]) -> AccessibilityTraits {
        guard let role = attributes["role"]?.string, roles.contains(role) else { return [] }
        return roleTraits.subtracting(traits(of: attributes))
    }

    static func children(of node: Node) -> AccessibilityChildBehavior? {
        guard containers.contains(node.name) else { return nil }
        switch node.attributes["role"]?.string {
        case let role? where groupingRoles.contains(role): return .combine
        case "img": return .ignore
        case nil: return node.attributes["aria-label"] != nil ? .contain : nil
        default: return nil
        }
    }

    static func arrow(_ direction: AccessibilityAdjustmentDirection) -> JSONValue {
        ["key": .string(direction == .increment ? "up" : "down"), "characters": "", "modifiers": [], "phase": "down"]
    }

    private static func role(_ name: String) -> AccessibilityTraits? {
        switch name {
        case "button": .isButton
        case "link": .isLink
        case "img": .isImage
        case "heading": .isHeader
        case "searchbox": .isSearchField
        case "switch", "checkbox": [.isButton, .isToggle]
        default: nil
        }
    }

    static func sliderRange(_ attributes: [String: JSONValue]) -> ClosedRange<Double> {
        let minimum = attributes["aria-valuemin"]?.number ?? 0
        let maximum = attributes["aria-valuemax"]?.number ?? 100
        return minimum <= maximum ? minimum...maximum : minimum...minimum
    }

    static func arrows(from now: Double, to value: Double) -> Array<JSONValue> {
        let steps = Int((value - now).rounded())
        let event = arrow(steps > 0 ? .increment : .decrement)
        return Array(repeating: event, count: min(abs(steps), 1000))
    }

    static func announce(_ message: String?, priority: String?) {
        guard let message, !message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        var text = AttributedString(message)
        switch priority {
        case "low": text.accessibilitySpeechAnnouncementPriority = .low
        case "high": text.accessibilitySpeechAnnouncementPriority = .high
        default: text.accessibilitySpeechAnnouncementPriority = .default
        }
        AccessibilityNotification.Announcement(text).post()
    }

    static func label(of node: Node) -> String {
        var label = ""
        for child in node.children {
            switch child.kind {
            case .text: label += child.text
            case .element: label += Self.label(of: child)
            case .fragment: continue
            }
        }
        return Whitespace.normal.collapsed(label).trimmingCharacters(in: .whitespaces)
    }

    static func rotorEntries(of node: Node) -> Array<RotorEntry> {
        let label = node.attributes["aria-label"]?.string ?? label(of: node)
        return names(node.attributes["ios:rotor"]).map { RotorEntry(id: node.id, rotor: $0, label: label) }
    }

    static func rotors(_ entries: Array<RotorEntry>) -> Array<(name: String, entries: Array<RotorEntry>)> {
        var rotors: Array<(name: String, entries: Array<RotorEntry>)> = []
        for entry in entries {
            if let index = rotors.firstIndex(where: { $0.name == entry.rotor }) {
                if !rotors[index].entries.contains(entry) { rotors[index].entries.append(entry) }
            } else {
                rotors.append((entry.rotor, [entry]))
            }
        }
        return rotors
    }

    static func heading(of attributes: [String: JSONValue]) -> AccessibilityHeadingLevel? {
        guard attributes["role"]?.string == "heading" else { return nil }
        switch attributes["aria-level"]?.number {
        case 1: return .h1
        case 2: return .h2
        case 3: return .h3
        case 4: return .h4
        case 5: return .h5
        case 6: return .h6
        default: return .unspecified
        }
    }
}

struct RotorEntry: Equatable, Identifiable {
    let id: Int
    let rotor: String
    let label: String
}

struct RotorEntries: PreferenceKey {
    static let defaultValue: Array<RotorEntry> = []

    static func reduce(value: inout Array<RotorEntry>, nextValue: () -> Array<RotorEntry>) {
        value += nextValue()
    }
}

struct RotorHost: ViewModifier {
    @State private var entries: Array<RotorEntry> = []
    @Environment(\.transitionNamespace) private var namespace

    func body(content: Content) -> some View {
        let rotors = Accessibility.rotors(entries)
        content
            .onPreferenceChange(RotorEntries.self) { entries = $0 }
            .transformPreference(RotorEntries.self) { $0 = [] }
            .modifier(Rotors(rotors: ArraySlice(rotors), namespace: namespace))
    }
}

enum Accessible {
    static func applied(to content: any View, _ node: Node, _ modifiers: ModifierSet) -> any View {
        let attributes = node.attributes
        var view = content
        if let children = Accessibility.children(of: node) {
            view = view.accessibilityElement(children: children)
        }
        if modifiers.contains(.acted), attributes["role"]?.string == "slider" {
            view = view.applying(AccessibleSlider(node: node))
        }
        if modifiers.contains(.described) { view = view.applying(AccessibleDescription(attributes: attributes)) }
        if modifiers.contains(.acted) { view = view.applying(AccessibleActions(node: node)) }
        if modifiers.contains(.a11yHidden) { view = hidden(view, attributes["aria-hidden"]) }
        if modifiers.contains(.identified) { view = identified(view, attributes["testid"]?.string) }
        if modifiers.contains(.navigated) { view = view.applying(AccessibleNavigation(node: node)) }
        return view
    }

    private static func hidden(_ view: some View, _ value: JSONValue?) -> any View {
        view.accessibilityHidden(value?.string == "true", isEnabled: value != nil)
    }

    private static func identified(_ view: some View, _ id: String?) -> any View {
        view.accessibilityIdentifier(id ?? "", isEnabled: id != nil)
    }
}

private struct AccessibleNavigation: ViewModifier {
    let node: Node
    @Environment(\.transitionNamespace) private var namespace

    func body(content: Content) -> some View {
        let entries = Accessibility.rotorEntries(of: node)
        content
            .ifLet(entries.isEmpty ? nil : namespace) { $0.accessibilityRotorEntry(id: node.id, in: $1) }
            .ifLet(namespace.flatMap { namespace in node.attributes["ios:linked-group"]?.string.map { ($0, namespace) } }) {
                $0.accessibilityLinkedGroup(id: $1.0, in: $1.1)
            }
            .preference(key: RotorEntries.self, value: entries)
    }
}

private struct Rotors: ViewModifier {
    let rotors: ArraySlice<(name: String, entries: Array<RotorEntry>)>
    let namespace: Namespace.ID?

    func body(content: Content) -> some View {
        if let rotor = rotors.first, let namespace {
            content
                .accessibilityRotor(Text(rotor.name)) {
                    ForEach(rotor.entries) { entry in
                        AccessibilityRotorEntry(Text(entry.label), id: entry.id, in: namespace)
                    }
                }
                .modifier(Self(rotors: rotors.dropFirst(), namespace: namespace))
        } else {
            content
        }
    }
}

struct AccessibilityFocus: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @AccessibilityFocusState private var isFocused: Bool

    func body(content: Content) -> some View {
        content
            .accessibilityFocused($isFocused)
            .onChange(of: node.attributes["ios:accessibility-focused"], initial: true) { _, value in
                guard case let .bool(focused) = value, focused != isFocused else { return }
                DispatchQueue.main.async { isFocused = focused }
            }
            .onChange(of: isFocused) { _, focused in
                if node.listens(to: "accessibilityfocusedchange") {
                    runtime.dispatch(node.id, "accessibilityfocusedchange", .bool(focused))
                }
            }
    }
}

private struct AccessibleDescription: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        let inputLabels = Accessibility.names(attributes["ios:input-labels"])
        let label = attributes["aria-label"]?.string
        let value = attributes["aria-valuetext"]?.string ?? attributes["aria-valuenow"]?.number?.formatted()
        let hint = attributes["aria-description"]?.string
        content
            .accessibilityLabel(Text(label ?? ""), isEnabled: label != nil)
            .accessibilityValue(Text(value ?? ""), isEnabled: value != nil)
            .accessibilityHint(Text(hint ?? ""), isEnabled: hint != nil)
            .accessibilityInputLabels(inputLabels.map { Text($0) }, isEnabled: !inputLabels.isEmpty)
            .accessibilityAddTraits(Accessibility.traits(of: attributes))
            .accessibilityRemoveTraits(Accessibility.replacedTraits(of: attributes))
            .accessibilityHeading(Accessibility.heading(of: attributes) ?? .unspecified)
            .accessibilitySortPriority(attributes["a11ysortpriority"]?.number ?? 0)
    }
}

private struct AccessibleActions: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let id = node.id
        let actions = (node.attachment("sn-actions")?.renderedChildren ?? []).filter { $0.name == "button" }
        content
            .accessibilityActions {
                ForEach(actions) { action in
                    Button(action.attributes["aria-label"]?.string ?? Accessibility.label(of: action)) {
                        runtime.dispatch(action.id, "click")
                    }
                }
            }
            .ifLet(node.listens(to: "a11yactivate") ? id : nil) { view, id in
                view.accessibilityAction { runtime.dispatch(id, "a11yactivate") }
            }
            .ifLet(node.listens(to: "a11yescape") ? id : nil) { view, id in
                view.accessibilityAction(.escape) { runtime.dispatch(id, "a11yescape") }
            }
            .modifier(MagicTap(id: node.listens(to: "a11ymagictap") ? id : nil))
    }
}

struct AccessibleSlider: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let range = Accessibility.sliderRange(node.attributes)
        let now = node.attributes["aria-valuenow"]?.number ?? (range.lowerBound + range.upperBound) / 2
        content
            .accessibilityRepresentation {
                Slider(
                    value: Binding(
                        get: { now },
                        set: { value in
                            guard node.listens(to: "keypress") else { return }
                            for event in Accessibility.arrows(from: now, to: value) { runtime.dispatch(node.id, "keypress", event) }
                        }),
                    in: range, step: 1
                )
            }
    }
}

private struct MagicTap: ViewModifier {
    let id: Int?
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        #if os(macOS)
            content
        #else
            content.ifLet(id) { view, id in
                view.accessibilityAction(.magicTap) { runtime.dispatch(id, "a11ymagictap") }
            }
        #endif
    }
}
