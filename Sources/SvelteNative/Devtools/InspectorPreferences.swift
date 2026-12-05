#if DEBUG
    import Observation
    import SwiftUI

    #if canImport(UIKit)
        import UIKit
    #endif

    @Observable
    final class DevtoolsState {
        var areAnimationsFrozen = false {
            didSet {
                #if canImport(UIKit)
                    UIView.setAnimationsEnabled(!areAnimationsFrozen)
                #endif
            }
        }
        var locale: Locale?
        var replies: [Int: CheckedContinuation<String, Never>] = [:]
        var nextRequest = 1

        func abandonReplies() {
            let reply = InspectorReply.encode(.failure(.failed("The app stopped or reloaded before it answered.")))
            for continuation in replies.values { continuation.resume(returning: reply) }
            replies.removeAll()
        }
    }

    struct DevtoolsOverrides: ViewModifier {
        let state: DevtoolsState

        func body(content: Content) -> some View {
            let isFrozen = state.areAnimationsFrozen
            content
                .transaction {
                    if isFrozen {
                        $0.animation = nil
                        $0.disablesAnimations = true
                    }
                }
                .ifLet(state.locale) { $0.environment(\.locale, $1) }
        }
    }

    enum InspectorPreferences {
        static func apply(_ request: InspectorRequest, to runtime: SvelteRuntime) throws(InspectorError) -> [String: JSONValue] {
            var expected: [String: JSONValue] = [:]
            if let appearance = request.appearance {
                guard ["light", "dark", "system"].contains(appearance) else { throw .invalid("appearance must be light, dark, or system.") }
                expected["systemColorScheme"] = .string(try prefer(appearance: appearance))
            }
            if let name = request.textSize {
                let size = Overrides.dynamicTypeSize(name)
                guard size != nil || name == "system" else { throw .invalid("\(name) is not a text size.") }
                expected["dynamicTypeSize"] = .string(EnvironmentSnapshot.name(of: try prefer(textSize: size)))
            }
            if let identifier = request.locale {
                let locale = identifier == "system" ? nil : Locale(identifier: identifier)
                runtime.devtools.locale = locale
                let languages = locale.map { JSONValue.array([.string($0.identifier(.bcp47))]) } ?? HostEnvironment.current["languages"]
                runtime.updateEnvironment(["languages": languages ?? .array([])])
                if let locale { expected["locale"] = .string(locale.identifier(.bcp47)) }
            }
            return expected
        }

        #if canImport(UIKit)
            private static var scenes: Array<UIWindowScene> {
                UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            }

            private static func systemTraits(of scene: UIWindowScene) -> UITraitCollection {
                #if os(visionOS)
                    scene.traitCollection
                #else
                    scene.screen.traitCollection
                #endif
            }
        #endif

        private static func prefer(appearance: String) throws(InspectorError) -> String {
            #if canImport(UIKit)
                var style = UIUserInterfaceStyle.light
                for scene in scenes {
                    switch appearance {
                    case "dark": scene.traitOverrides.userInterfaceStyle = .dark
                    case "light": scene.traitOverrides.userInterfaceStyle = .light
                    default: scene.traitOverrides.remove(UITraitUserInterfaceStyle.self)
                    }
                    style =
                        appearance == "system" ? systemTraits(of: scene).userInterfaceStyle : scene.traitOverrides.userInterfaceStyle
                }
                return style == .dark ? "dark" : "light"
            #else
                throw .unsupported("Changing the appearance needs UIKit, so it isn't available in a macOS app.")
            #endif
        }

        private static func prefer(textSize: DynamicTypeSize?) throws(InspectorError) -> DynamicTypeSize {
            #if canImport(UIKit)
                var size = textSize ?? .large
                for scene in scenes {
                    if let textSize {
                        scene.traitOverrides.preferredContentSizeCategory = UIContentSizeCategory(textSize)
                    } else {
                        scene.traitOverrides.remove(UITraitPreferredContentSizeCategory.self)
                        size = DynamicTypeSize(systemTraits(of: scene).preferredContentSizeCategory) ?? .large
                    }
                }
                return size
            #else
                throw .unsupported("Changing the text size needs UIKit, so it isn't available in a macOS app.")
            #endif
        }
    }
#endif
