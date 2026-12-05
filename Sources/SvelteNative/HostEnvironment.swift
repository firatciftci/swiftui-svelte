import SwiftUI

#if canImport(UIKit)
    import UIKit
#elseif canImport(AppKit)
    import AppKit
#endif

enum HostEnvironment {
    static var current: [String: JSONValue] {
        let version = ProcessInfo.processInfo.operatingSystemVersion
        let system = "\(version.majorVersion).\(version.minorVersion).\(version.patchVersion)"
        #if os(iOS) || os(visionOS)
            let isPad = UIDevice.current.userInterfaceIdiom == .pad
            let isDark = UITraitCollection.current.userInterfaceStyle == .dark
            let reduceMotion = UIAccessibility.isReduceMotionEnabled
            let reduceTransparency = UIAccessibility.isReduceTransparencyEnabled
            let increaseContrast = UIAccessibility.isDarkerSystemColorsEnabled
        #elseif os(macOS)
            let isPad = false
            let isDark = NSApp?.effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
            let reduceMotion = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
            let reduceTransparency = NSWorkspace.shared.accessibilityDisplayShouldReduceTransparency
            let increaseContrast = NSWorkspace.shared.accessibilityDisplayShouldIncreaseContrast
        #else
            let isPad = false
            let isDark = false
            let reduceMotion = false
            let reduceTransparency = false
            let increaseContrast = false
        #endif
        let languages = Locale.preferredLanguages.isEmpty ? ["en-US"] : Locale.preferredLanguages
        let localization = Locale.Language(identifier: Bundle.main.preferredLocalizations.first ?? "en")
        var snapshot = EnvironmentSnapshot()
        snapshot.colorScheme = isDark ? .dark : .light
        snapshot.systemColorScheme = snapshot.colorScheme
        snapshot.reduceMotion = reduceMotion
        snapshot.reduceTransparency = reduceTransparency
        snapshot.increaseContrast = increaseContrast
        snapshot.locale = .current
        snapshot.timeZone = .current
        snapshot.layoutDirection = localization.characterDirection == .rightToLeft ? .rightToLeft : .leftToRight
        return snapshot.dictionary.merging([
            "languages": .array(languages.map(JSONValue.string)),
            "onLine": true,
            "processors": .number(Double(ProcessInfo.processInfo.activeProcessorCount)),
            "userAgent": .string(userAgent(platform: EnvironmentSnapshot.platformName, isPad: isPad, system: system)),
        ]) { _, host in host }
    }

    static func userAgent(platform: String, isPad: Bool, system: String) -> String {
        let name =
            switch platform {
            case "macos": "macOS"
            case "visionos": "visionOS"
            default: isPad ? "iPadOS" : "iOS"
            }
        return "sveltenative (\(name) \(system))"
    }
}

struct AccessibilitySettings: Equatable {
    var voiceOver = false
    var switchControl = false
    var differentiateWithoutColor = false
    var invertColors = false
    var boldText = false
    var buttonShapes = false
}

struct EnvironmentSnapshot: Equatable {
    var colorScheme = ColorScheme.light
    var systemColorScheme = ColorScheme.light
    var increaseContrast = false
    var reduceMotion = false
    var reduceTransparency = false
    var accessibility = AccessibilitySettings()
    var dynamicTypeSize = DynamicTypeSize.large
    var locale = Locale(identifier: "en_US")
    var timeZone = TimeZone(identifier: "UTC") ?? .current
    var layoutDirection = LayoutDirection.leftToRight
    var horizontalSizeClass: String?
    var verticalSizeClass: String?
    var scenePhase = ScenePhase.active
    var safeAreaInsets = EdgeInsets()
    var keyboardHeight = 0.0
    var reservedRegions: Array<ReservedArea> = []
    var hinge: Hinge?
    var viewportWidth: CGFloat = 0
    var viewportHeight: CGFloat = 0
    var pixelRatio: CGFloat = 1
    var fontScale: CGFloat = 1
    var custom: [String: JSONValue] = [:]

    static var supportsLiquidGlass: Bool {
        guard Bundle.main.object(forInfoDictionaryKey: "UIDesignRequiresCompatibility") as? Bool != true else { return false }
        if #available(iOS 26, macOS 26, visionOS 26, *) { return true }
        return false
    }

    var dictionary: [String: JSONValue] {
        [
            "colorScheme": colorScheme == .dark ? "dark" : "light",
            "systemColorScheme": systemColorScheme == .dark ? "dark" : "light",
            "liquidGlass": .bool(Self.supportsLiquidGlass),
            "increaseContrast": .bool(increaseContrast),
            "reduceMotion": .bool(reduceMotion),
            "reduceTransparency": .bool(reduceTransparency),
            "voiceOver": .bool(accessibility.voiceOver),
            "switchControl": .bool(accessibility.switchControl),
            "differentiateWithoutColor": .bool(accessibility.differentiateWithoutColor),
            "invertColors": .bool(accessibility.invertColors),
            "boldText": .bool(accessibility.boldText),
            "buttonShapes": .bool(accessibility.buttonShapes),
            "dynamicTypeSize": .string(Self.name(of: dynamicTypeSize)),
            "locale": .string(locale.identifier(.bcp47)),
            "timeZone": .string(timeZone.identifier),
            "layoutDirection": layoutDirection == .rightToLeft ? "rightToLeft" : "leftToRight",
            "horizontalSizeClass": horizontalSizeClass.map(JSONValue.string) ?? .null,
            "verticalSizeClass": verticalSizeClass.map(JSONValue.string) ?? .null,
            "scenePhase": .string(Self.name(of: scenePhase)),
            "safeAreaInsets": [
                "top": .number(Self.points(safeAreaInsets.top)),
                "leading": .number(Self.points(safeAreaInsets.leading)),
                "bottom": .number(Self.points(safeAreaInsets.bottom)),
                "trailing": .number(Self.points(safeAreaInsets.trailing)),
            ],
            "keyboardHeight": .number(Self.points(keyboardHeight)),
            "reservedRegions": ReservedArea.json(reservedRegions),
            "hinge": hinge?.json ?? .null,
            "viewportWidth": .number(Self.points(viewportWidth)),
            "viewportHeight": .number(Self.points(viewportHeight)),
            "pixelRatio": JSONValue(pixelRatio),
            "fontScale": JSONValue(fontScale),
            "platform": .string(Self.platformName),
            "idiom": .string(Self.idiomName),
            "custom": .object(custom),
        ]
    }

    private static func points(_ value: CGFloat) -> Double {
        (Double(value) * 100).rounded() / 100
    }

    static var platformName: String {
        #if os(macOS)
            "macos"
        #elseif os(visionOS)
            "visionos"
        #else
            "ios"
        #endif
    }

    static func fontScale(of size: DynamicTypeSize) -> CGFloat {
        #if canImport(UIKit)
            fontScale(compatibleWith: UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(size)))
        #else
            1
        #endif
    }

    #if canImport(UIKit)
        static func fontScale(compatibleWith traits: UITraitCollection?) -> CGFloat {
            UIFontMetrics.default.scaledValue(for: 17, compatibleWith: traits) / 17
        }
    #endif

    static var idiomName: String {
        #if os(macOS)
            "mac"
        #else
            switch UIDevice.current.userInterfaceIdiom {
            case .pad: "pad"
            case .tv: "tv"
            case .mac: "mac"
            case .vision: "vision"
            default: "phone"
            }
        #endif
    }

    static func name(of size: DynamicTypeSize) -> String {
        switch size {
        case .xSmall: "xSmall"
        case .small: "small"
        case .medium: "medium"
        case .large: "large"
        case .xLarge: "xLarge"
        case .xxLarge: "xxLarge"
        case .xxxLarge: "xxxLarge"
        case .accessibility1: "accessibility1"
        case .accessibility2: "accessibility2"
        case .accessibility3: "accessibility3"
        case .accessibility4: "accessibility4"
        case .accessibility5: "accessibility5"
        @unknown default: "large"
        }
    }

    static func name(of phase: ScenePhase) -> String {
        switch phase {
        case .active: "active"
        case .inactive: "inactive"
        case .background: "background"
        @unknown default: "active"
        }
    }

    #if os(iOS) || os(visionOS)
        static func name(of sizeClass: UserInterfaceSizeClass?) -> String? {
            switch sizeClass {
            case .compact: "compact"
            case .regular: "regular"
            case nil: nil
            @unknown default: nil
            }
        }
    #endif
}
