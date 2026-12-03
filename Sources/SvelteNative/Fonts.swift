import SwiftUI

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

enum TextStyle: String, CaseIterable {
    case largeTitle, title, title2, title3, headline, subheadline, body, callout, footnote, caption, caption2

    init?(_ value: JSONValue?) {
        guard let name = value?.string else { return nil }
        self.init(rawValue: name)
    }

    var style: Font.TextStyle { metrics.style }
    var pointSize: Double { metrics.pointSize }
    var font: Font { .system(style) }

    private var metrics: (style: Font.TextStyle, pointSize: Double) {
        switch self {
        case .largeTitle: (.largeTitle, 34)
        case .title: (.title, 28)
        case .title2: (.title2, 22)
        case .title3: (.title3, 20)
        case .headline: (.headline, 17)
        case .subheadline: (.subheadline, 15)
        case .body: (.body, 17)
        case .callout: (.callout, 16)
        case .footnote: (.footnote, 13)
        case .caption: (.caption, 12)
        case .caption2: (.caption2, 11)
        }
    }

    #if canImport(UIKit)
        var uiStyle: UIFont.TextStyle {
            switch self {
            case .largeTitle: .largeTitle
            case .title: .title1
            case .title2: .title2
            case .title3: .title3
            case .headline: .headline
            case .subheadline: .subheadline
            case .body: .body
            case .callout: .callout
            case .footnote: .footnote
            case .caption: .caption1
            case .caption2: .caption2
            }
        }
    #endif
}

enum Fonts {
    static func custom(
        _ name: String, size: Double?, style: String?, fallbacks: Array<String>, dynamicTypeSize: DynamicTypeSize? = nil
    ) -> Font {
        let textStyle = style.flatMap(TextStyle.init(rawValue:))
        guard !fallbacks.isEmpty else {
            guard let textStyle else {
                return size.map { .custom(name, fixedSize: CGFloat($0)) } ?? .custom(name, size: 17, relativeTo: .body)
            }
            return .custom(name, size: CGFloat(size ?? textStyle.pointSize), relativeTo: textStyle.style)
        }
        let font = cascade(name, size: CGFloat(size ?? (textStyle ?? .body).pointSize), fallbacks: fallbacks)
        #if canImport(UIKit)
            if let scaling = textStyle ?? (size == nil ? .body : nil) {
                let metrics = UIFontMetrics(forTextStyle: scaling.uiStyle)
                guard let dynamicTypeSize else { return Font(metrics.scaledFont(for: font)) }
                let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(dynamicTypeSize))
                return Font(metrics.scaledFont(for: font, compatibleWith: traits))
            }
        #endif
        return Font(font)
    }

    static func descriptor(_ name: String, size: CGFloat, fallbacks: Array<String>) -> PlatformFontDescriptor {
        #if canImport(UIKit)
            UIFontDescriptor(name: name, size: size).addingAttributes([
                .cascadeList: fallbacks.map { UIFontDescriptor(name: $0, size: size) }
            ])
        #else
            NSFontDescriptor(name: name, size: size).addingAttributes([
                .cascadeList: fallbacks.map { NSFontDescriptor(name: $0, size: size) }
            ])
        #endif
    }

    static func cascade(_ name: String, size: CGFloat, fallbacks: Array<String>) -> PlatformFont {
        let descriptor = descriptor(name, size: size, fallbacks: fallbacks)
        #if canImport(UIKit)
            return UIFont(descriptor: descriptor, size: size)
        #else
            return NSFont(descriptor: descriptor, size: size) ?? .systemFont(ofSize: size)
        #endif
    }
}

#if canImport(UIKit)
    typealias PlatformFont = UIFont
    typealias PlatformFontDescriptor = UIFontDescriptor
#else
    typealias PlatformFont = NSFont
    typealias PlatformFontDescriptor = NSFontDescriptor
#endif
