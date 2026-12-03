import SwiftUI

enum Styles {
    static func font(_ attributes: [String: JSONValue], dynamicTypeSize: DynamicTypeSize? = nil) -> Font? {
        if let name = attributes["fontname"]?.string {
            return Fonts.custom(
                name, size: attributes["size"]?.number, style: attributes["font"]?.string,
                fallbacks: names(attributes["fontfallbacks"]), dynamicTypeSize: dynamicTypeSize)
        }
        if let size = attributes["size"]?.number {
            return .system(size: size, design: design(attributes["design"]?.string))
        }
        return TextStyle(attributes["font"])?.font
    }

    static func font(
        _ attributes: [String: JSONValue], inheriting base: TextBase, dynamicTypeSize: DynamicTypeSize? = nil
    ) -> Font? {
        guard attributes["fontname"]?.string == nil, base.fontName != nil,
            attributes["size"]?.number != nil || attributes["font"]?.string != nil
        else { return font(attributes, dynamicTypeSize: dynamicTypeSize) }
        let merged = base.merged(attributes)
        var inherited: [String: JSONValue] = ["fontname": .string(merged.fontName ?? "")]
        if let size = merged.size { inherited["size"] = .number(size) }
        if let style = merged.font { inherited["font"] = .string(style) }
        if !merged.fontFallbacks.isEmpty { inherited["fontfallbacks"] = .array(merged.fontFallbacks.map(JSONValue.string)) }
        return font(inherited, dynamicTypeSize: dynamicTypeSize)
    }

    static func names(_ value: JSONValue?) -> Array<String> {
        guard case let .array(values)? = value else { return [] }
        return values.compactMap(\.string)
    }

    static func padding(_ value: JSONValue?) -> CGFloat {
        switch value {
        case let .number(length): length
        case let .string(text): Double(text) ?? (value?.isTrue == true ? 16 : 0)
        case .bool(true): 16
        default: 0
        }
    }

    static func design(_ name: String?) -> Font.Design? {
        switch name {
        case "default": .default
        case "rounded": .rounded
        case "serif": .serif
        case "monospaced": .monospaced
        default: nil
        }
    }

    static func weight(_ name: String?) -> Font.Weight? {
        switch name {
        case "ultraLight": .ultraLight
        case "thin": .thin
        case "light": .light
        case "regular": .regular
        case "medium": .medium
        case "semibold": .semibold
        case "bold": .bold
        case "heavy": .heavy
        case "black": .black
        default: nil
        }
    }

    static func layoutDirection(_ name: String?) -> LayoutDirection? {
        switch name {
        case "ltr": .leftToRight
        case "rtl": .rightToLeft
        default: nil
        }
    }

    static func alignment(_ name: String?) -> Alignment {
        if let name, let horizontal = CustomAlignments.horizontal(name), let vertical = CustomAlignments.vertical(name) {
            return Alignment(horizontal: horizontal, vertical: vertical)
        }
        return switch name {
        case "top": .top
        case "bottom": .bottom
        case "leading": .leading
        case "trailing": .trailing
        case "topLeading": .topLeading
        case "topTrailing": .topTrailing
        case "bottomLeading": .bottomLeading
        case "bottomTrailing": .bottomTrailing
        case "leadingFirstTextBaseline": .leadingFirstTextBaseline
        case "centerFirstTextBaseline": .centerFirstTextBaseline
        case "trailingFirstTextBaseline": .trailingFirstTextBaseline
        case "leadingLastTextBaseline": .leadingLastTextBaseline
        case "centerLastTextBaseline": .centerLastTextBaseline
        case "trailingLastTextBaseline": .trailingLastTextBaseline
        default: .center
        }
    }

    static func horizontalAlignment(_ name: String?) -> HorizontalAlignment {
        if let name, let custom = CustomAlignments.horizontal(name) { return custom }
        return switch name {
        case "leading": .leading
        case "trailing": .trailing
        case "listRowSeparatorLeading": .listRowSeparatorLeading
        case "listRowSeparatorTrailing": .listRowSeparatorTrailing
        default: .center
        }
    }

    static func verticalAlignment(_ name: String?) -> VerticalAlignment {
        if let name, let custom = CustomAlignments.vertical(name) { return custom }
        return switch name {
        case "top": .top
        case "bottom": .bottom
        case "firstTextBaseline": .firstTextBaseline
        case "lastTextBaseline": .lastTextBaseline
        default: .center
        }
    }

    static func imageScale(_ name: String?) -> Image.Scale? {
        switch name {
        case "small": .small
        case "medium": .medium
        case "large": .large
        default: nil
        }
    }

    static func truncationMode(_ name: String?) -> Text.TruncationMode? {
        switch name {
        case "head": .head
        case "middle": .middle
        case "tail": .tail
        default: nil
        }
    }
}
