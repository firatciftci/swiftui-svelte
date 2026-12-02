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
        case "button": .isButton
        case "header": .isHeader
        case "link": .isLink
        case "image": .isImage
        case "selected": .isSelected
        case "modal": .isModal
        case "toggle": .isToggle
        case "staticText": .isStaticText
        case "searchField": .isSearchField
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

    static func children(_ name: String?) -> AccessibilityChildBehavior? {
        switch name {
        case "combine": .combine
        case "contain": .contain
        case "ignore": .ignore
        default: nil
        }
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

    static func rotorEntries(_ name: String, in node: Node) -> Array<RotorEntry> {
        var entries: Array<RotorEntry> = []
        for child in node.children where child.kind == .element {
            if names(child.attributes["a11yrotor"]).contains(name) {
                entries.append(RotorEntry(id: child.id, label: child.attributes["a11ylabel"]?.string ?? label(of: child)))
            }
            entries += rotorEntries(name, in: child)
        }
        return entries
    }

    static func heading(_ value: JSONValue?) -> AccessibilityHeadingLevel? {
        switch value {
        case .bool(true), .string(""): .unspecified
        case .number(1): .h1
        case .number(2): .h2
        case .number(3): .h3
        case .number(4): .h4
        case .number(5): .h5
        case .number(6): .h6
        default: nil
        }
    }
}

struct RotorEntry: Equatable, Identifiable {
    let id: Int
    let label: String
}

enum Accessible {
    static func applied(to content: any View, _ node: Node, _ modifiers: ModifierSet) -> any View {
        let attributes = node.attributes
        var view = content
        if let children = Accessibility.children(attributes["a11ychildren"]?.string) {
            view = view.accessibilityElement(children: children)
        }
        if modifiers.contains(.described) { view = view.applying(AccessibleDescription(attributes: attributes)) }
        if modifiers.contains(.acted) { view = view.applying(AccessibleActions(node: node)) }
        if modifiers.contains(.a11yHidden) { view = hidden(view, attributes["a11yhidden"]) }
        if modifiers.contains(.identified) { view = identified(view, attributes["testid"]?.string) }
        if modifiers.contains(.navigated) { view = view.applying(AccessibleNavigation(node: node)) }
        return view
    }

    private static func hidden(_ view: some View, _ value: JSONValue?) -> any View {
        view.accessibilityHidden(value?.isTrue == true, isEnabled: value != nil)
    }

    private static func identified(_ view: some View, _ id: String?) -> any View {
        view.accessibilityIdentifier(id ?? "", isEnabled: id != nil)
    }
}

private struct AccessibleNavigation: ViewModifier {
    let node: Node
    @Environment(\.transitionNamespace) private var namespace

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let isEntry = !Accessibility.names(attributes["a11yrotor"]).isEmpty
        content
            .ifLet(isEntry ? namespace : nil) { $0.accessibilityRotorEntry(id: node.id, in: $1) }
            .ifLet(namespace.flatMap { namespace in attributes["a11ylinkedgroup"]?.string.map { ($0, namespace) } }) {
                $0.accessibilityLinkedGroup(id: $1.0, in: $1.1)
            }
            .modifier(Rotors(node: node, names: ArraySlice(Accessibility.names(attributes["a11yrotors"])), namespace: namespace))
    }
}

private struct Rotors: ViewModifier {
    let node: Node
    let names: ArraySlice<String>
    let namespace: Namespace.ID?

    func body(content: Content) -> some View {
        if let name = names.first, let namespace {
            content
                .accessibilityRotor(Text(name)) {
                    ForEach(Accessibility.rotorEntries(name, in: node)) { entry in
                        AccessibilityRotorEntry(Text(entry.label), id: entry.id, in: namespace)
                    }
                }
                .modifier(Self(node: node, names: names.dropFirst(), namespace: namespace))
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
            .onChange(of: node.attributes["a11yfocused"], initial: true) { _, value in
                guard case let .bool(focused) = value, focused != isFocused else { return }
                DispatchQueue.main.async { isFocused = focused }
            }
            .onChange(of: isFocused) { _, focused in
                if node.listens(to: "a11yfocusedchange") { runtime.dispatch(node.id, "a11yfocusedchange", .bool(focused)) }
            }
    }
}

private struct AccessibleDescription: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        let inputLabels = Accessibility.names(attributes["a11yinputlabels"])
        let label = attributes["a11ylabel"]?.string
        let value = attributes["a11yvalue"]?.string
        let hint = attributes["a11yhint"]?.string
        content
            .accessibilityLabel(Text(label ?? ""), isEnabled: label != nil)
            .accessibilityValue(Text(value ?? ""), isEnabled: value != nil)
            .accessibilityHint(Text(hint ?? ""), isEnabled: hint != nil)
            .accessibilityInputLabels(inputLabels.map { Text($0) }, isEnabled: !inputLabels.isEmpty)
            .accessibilityAddTraits(Accessibility.traits(attributes["a11ytraits"]) ?? [])
            .accessibilityRemoveTraits(Accessibility.traits(attributes["a11yremovetraits"]) ?? [])
            .accessibilityHeading(Accessibility.heading(attributes["a11yheading"]) ?? .unspecified)
            .accessibilitySortPriority(attributes["a11ysortpriority"]?.number ?? 0)
    }
}

private struct AccessibleActions: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let id = node.id
        let names = Accessibility.names(node.attributes["a11yactions"])
        content
            .accessibilityActions {
                ForEach(names, id: \.self) { name in
                    Button(name) { runtime.dispatch(id, "a11yaction", .string(name)) }
                }
            }
            .ifLet(node.listens(to: "a11yactivate") ? id : nil) { view, id in
                view.accessibilityAction { runtime.dispatch(id, "a11yactivate") }
            }
            .ifLet(node.listens(to: "a11yescape") ? id : nil) { view, id in
                view.accessibilityAction(.escape) { runtime.dispatch(id, "a11yescape") }
            }
            .modifier(MagicTap(id: node.listens(to: "a11ymagictap") ? id : nil))
            .ifLet(node.listens(to: "a11yadjust") ? id : nil) { view, id in
                view.accessibilityAdjustableAction { direction in
                    runtime.dispatch(id, "a11yadjust", direction == .increment ? "increment" : "decrement")
                }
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

struct AccessibilityStandIn: ViewModifier {
    let node: Node
    @State private var size: CGSize?

    func body(content: Content) -> some View {
        content
            .onGeometryChange(for: CGSize.self, of: \.size) { size = $0 }
            .accessibilityRepresentation {
                Children(node: node).frame(width: size?.width, height: size?.height)
            }
    }
}
