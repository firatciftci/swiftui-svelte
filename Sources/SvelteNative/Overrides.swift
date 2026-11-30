import SwiftUI

enum Overrides {
    @available(visionOS 26, *)
    static func feedback(_ value: JSONValue?) -> SensoryFeedback? {
        switch value {
        case let .string(name): named(name)
        case let .object(options): impact(options)
        default: nil
        }
    }

    @available(visionOS 26, *)
    private static func named(_ name: String) -> SensoryFeedback? {
        switch name {
        case "success": .success
        case "warning": .warning
        case "error": .error
        case "selection": .selection
        case "increase": .increase
        case "decrease": .decrease
        case "start": .start
        case "stop": .stop
        case "alignment": .alignment
        case "levelChange": .levelChange
        case "impact": .impact
        default: nil
        }
    }

    @available(visionOS 26, *)
    private static func impact(_ options: [String: JSONValue]) -> SensoryFeedback? {
        let intensity = min(max(options["intensity"]?.number ?? 1, 0), 1)
        switch options["flexibility"]?.string {
        case "rigid": return .impact(flexibility: .rigid, intensity: intensity)
        case "solid": return .impact(flexibility: .solid, intensity: intensity)
        case "soft": return .impact(flexibility: .soft, intensity: intensity)
        default: break
        }
        switch options["weight"]?.string {
        case "light": return .impact(weight: .light, intensity: intensity)
        case "heavy": return .impact(weight: .heavy, intensity: intensity)
        default: return .impact(weight: .medium, intensity: intensity)
        }
    }

    static func colorScheme(_ name: String?) -> ColorScheme? {
        switch name {
        case "light": .light
        case "dark": .dark
        default: nil
        }
    }

    static func dynamicTypeSize(_ name: String?) -> DynamicTypeSize? {
        DynamicTypeSize.allCases.first { EnvironmentSnapshot.name(of: $0) == name }
    }

    static func dynamicTypeSizes(_ value: JSONValue?) -> ClosedRange<DynamicTypeSize>? {
        switch value {
        case let .object(options):
            let lower = dynamicTypeSize(options["min"]?.string) ?? DynamicTypeSize.allCases.first ?? .xSmall
            let upper = dynamicTypeSize(options["max"]?.string) ?? DynamicTypeSize.allCases.last ?? .accessibility5
            return lower <= upper ? lower...upper : nil
        default:
            return nil
        }
    }

    #if os(iOS)
        static func keyboardDismissal(_ name: String?) -> ScrollDismissesKeyboardMode? {
            switch name {
            case "automatic": .automatic
            case "immediately": .immediately
            case "interactively": .interactively
            case "never": .never
            default: nil
            }
        }
    #endif
}

struct Preferences: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        content
            .modifier(Feedback(attributes: attributes))
            .overriding(\.colorScheme, with: Overrides.colorScheme(attributes["colorscheme"]?.string))
            .preferredColorScheme(Overrides.colorScheme(attributes["preferredcolorscheme"]?.string))
            .modifier(TypeSize(value: attributes["dynamictypesize"]))
            .modifier(KeyboardDismissal(name: attributes["scrolldismisseskeyboard"]?.string))
            .modifier(Redaction(attributes: attributes))
            .ifLet(attributes["labelshidden"]) { $0.labelsVisibility($1.isTrue ? .hidden : .visible) }
    }
}

struct Redaction: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        let added = Self.reasons(attributes["redacted"])
        let isUnredacted = attributes["unredacted"]?.isTrue == true
        content
            .gated(attributes["privacysensitive"]?.isTrue == true) { $0.privacySensitive() }
            .transformEnvironment(\.redactionReasons) { reasons in
                if isUnredacted { reasons = [] } else { reasons.formUnion(added) }
            }
    }

    static func reasons(_ value: JSONValue?) -> RedactionReasons {
        switch value {
        case .array(let items):
            var union: RedactionReasons = []
            for item in items { union.formUnion(reasons(item)) }
            return union
        case .string("privacy"): return .privacy
        case .string("invalidated"): return .invalidated
        case .string("placeholder"), .string(""), .bool(true): return .placeholder
        default: return []
        }
    }
}

private struct Feedback: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        if #available(visionOS 26, *) {
            let feedback = Overrides.feedback(attributes["sensoryfeedback"])
            content.sensoryFeedback(trigger: attributes["feedbacktrigger"] ?? .null) { _, _ in feedback }
        } else {
            content
        }
    }
}

private struct KeyboardDismissal: ViewModifier {
    let name: String?

    func body(content: Content) -> some View {
        #if os(iOS)
            content.ifLet(Overrides.keyboardDismissal(name)) { $0.scrollDismissesKeyboard($1) }
        #else
            content
        #endif
    }
}

private struct TypeSize: ViewModifier {
    let value: JSONValue?
    @Environment(\.font) private var font

    func body(content: Content) -> some View {
        let size = Overrides.dynamicTypeSize(value?.string)
        let sizes = Overrides.dynamicTypeSizes(value)
        content
            .overriding(\.font, with: font == nil && (size != nil || sizes != nil) ? Font.body : nil)
            .transformEnvironment(\.dynamicTypeSize) { current in
                if let size { current = size } else if let sizes { current = min(max(current, sizes.lowerBound), sizes.upperBound) }
            }
    }
}
