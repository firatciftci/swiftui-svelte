import SwiftUI

enum Keys {
    static let inputs: Set<String> = ["input", "textarea", "sn-search"]

    private static let named: Array<(name: String, key: KeyEquivalent)> = [
        ("return", .return), ("escape", .escape), ("delete", .delete), ("deleteforward", .deleteForward), ("tab", .tab),
        ("space", .space), ("up", .upArrow), ("down", .downArrow), ("left", .leftArrow), ("right", .rightArrow), ("home", .home),
        ("end", .end), ("pageup", .pageUp), ("pagedown", .pageDown), ("clear", .clear),
    ]

    private static let modifiers: Array<(name: String, modifier: EventModifiers)> = [
        ("cmd", .command), ("shift", .shift), ("option", .option), ("ctrl", .control),
    ]

    static func key(_ name: String) -> KeyEquivalent? {
        if let key = named.first(where: { $0.name == name })?.key { return key }
        guard name.count == 1, let character = name.first else { return nil }
        return KeyEquivalent(character)
    }

    static func name(of key: KeyEquivalent) -> String {
        named.first { $0.key == key }?.name ?? String(key.character)
    }

    static func names(of modifiers: EventModifiers) -> Array<String> {
        Self.modifiers.filter { modifiers.contains($0.modifier) }.map(\.name)
    }

    static func shortcut(_ value: JSONValue?) -> KeyboardShortcut? {
        guard case let .string(text) = value else { return nil }
        switch text {
        case "default": return .defaultAction
        case "cancel": return .cancelAction
        default: break
        }
        let isPlus = text == "+" || text.hasSuffix("++")
        var parts = (isPlus ? String(text.dropLast()) : text).split(separator: "+", omittingEmptySubsequences: false).map(String.init)
        guard let last = parts.popLast(), let key = key(isPlus ? "+" : last) else { return nil }
        var held: EventModifiers = []
        for part in parts {
            guard let modifier = Self.modifiers.first(where: { $0.name == part })?.modifier, !held.contains(modifier) else { return nil }
            held.insert(modifier)
        }
        return KeyboardShortcut(key, modifiers: held)
    }

    static func set(_ value: JSONValue?) -> Set<KeyEquivalent>? {
        guard case let .array(items) = value else { return nil }
        var keys: Set<KeyEquivalent> = []
        for item in items {
            guard case let .string(name) = item, let key = key(name) else { return nil }
            keys.insert(key)
        }
        return keys
    }

    static func payload(_ press: KeyPress) -> JSONValue {
        let phase =
            switch press.phase {
            case .repeat: "repeat"
            case .up: "up"
            default: "down"
            }
        return [
            "key": .string(name(of: press.key)), "characters": .string(press.characters),
            "modifiers": .array(names(of: press.modifiers).map(JSONValue.string)), "phase": .string(phase),
        ]
    }
}

struct KeyboardHandlers: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let isInput = Keys.inputs.contains(node.name)
        let keys = Keys.set(attributes["keys"])
        focusing(content, isEnabled: attributes["focusable"]?.isTrue == true && !isInput)
            .modifier(FocusScope(node: node))
            .onKeyPress(phases: [.down, .repeat]) { press in
                guard node.listens(to: "keypress"), keys?.contains(press.key) ?? true else { return .ignored }
                if runtime.dispatchCancelable(node.id, "keypress", Keys.payload(press)) { return .handled }
                return keys == nil ? .ignored : .handled
            }
            .onSubmit(of: .text) {
                if !isInput, node.listens(to: "submit") { runtime.submit(node.id) }
            }
            .submitScope(attributes["submitscope"]?.isTrue == true)
    }

    @ViewBuilder private func focusing(_ content: Content, isEnabled: Bool) -> some View {
        if isEnabled {
            content.focusable().modifier(Focusable(node: node))
        } else {
            content
        }
    }
}

extension EnvironmentValues {
    @Entry var focusScope: FocusState<JSONValue?>.Binding?
}

private struct FocusScope: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.focusScope) private var inherited
    @FocusState private var focus: JSONValue?

    func body(content: Content) -> some View {
        let isScope = node.attributes["focus"] != nil || node.listens(to: "focuschange")
        content
            .environment(\.focusScope, isScope ? $focus : inherited)
            .onChange(of: node.attributes["focus"], initial: true) { _, requested in
                let target = requested == .null ? nil : requested
                guard isScope, target != focus else { return }
                DispatchQueue.main.async { focus = target }
            }
            .onChange(of: focus) { _, value in
                let reported = value ?? .null
                guard isScope, reported != node.attributes["focus"] ?? .null else { return }
                runtime.edit(node, "focus", to: reported, event: "focuschange")
            }
    }
}
