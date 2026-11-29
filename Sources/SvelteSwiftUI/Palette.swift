import SwiftUI

#if canImport(UIKit)
    import UIKit
#elseif canImport(AppKit)
    import AppKit
#endif

enum Palette {
    static func color(_ value: String?) -> Color? {
        guard let value = value?.trimmingCharacters(in: .whitespaces), !value.isEmpty else { return nil }
        let lowercased = value.lowercased()
        if let named = named(lowercased) { return named }
        if value.hasPrefix("#") { return hex(value.dropFirst()) }
        if let system = system(value) { return system }
        if let rgb = cssNames[lowercased] {
            return Color(
                .sRGB, red: Double(rgb >> 16 & 0xFF) / 255, green: Double(rgb >> 8 & 0xFF) / 255,
                blue: Double(rgb & 0xFF) / 255)
        }
        return functional(lowercased)
    }

    static func style(_ value: JSONValue?) -> AnyShapeStyle? {
        switch value {
        case let .string(name):
            if let style = material(name) ?? hierarchical(name) { return style }
            if name.hasSuffix(".gradient"), let color = color(String(name.dropLast(9))) {
                return AnyShapeStyle(color.gradient)
            }
            return color(name).map { AnyShapeStyle($0) }
        case let .object(options):
            return gradient(options)
        default:
            return nil
        }
    }

    static func hex(_ color: Color.Resolved) -> String {
        let channels = [color.red, color.green, color.blue, color.opacity].map { Int((min(max($0, 0), 1) * 255).rounded()) }
        let digits = (channels[3] == 255 ? channels.prefix(3) : channels[...]).map { String(format: "%02X", $0) }
        return "#" + digits.joined()
    }

    private static func named(_ name: String) -> Color? {
        switch name {
        case "primary": .primary
        case "secondary": .secondary
        case "accent": .accentColor
        case "red": .red
        case "orange": .orange
        case "yellow": .yellow
        case "green": .green
        case "mint": .mint
        case "teal": .teal
        case "cyan": .cyan
        case "blue": .blue
        case "indigo": .indigo
        case "purple": .purple
        case "pink": .pink
        case "brown": .brown
        case "gray": .gray
        case "white": .white
        case "black": .black
        case "clear", "transparent": .clear
        default: nil
        }
    }

    private static func hex(_ digits: Substring) -> Color? {
        guard [3, 4, 6, 8].contains(digits.count), digits.allSatisfy(\.isHexDigit), let value = UInt64(digits, radix: 16)
        else { return nil }
        let isShort = digits.count <= 4
        let hasAlpha = digits.count == 4 || digits.count == 8
        let width: UInt64 = isShort ? 4 : 8
        let maximum = Double((1 << width) - 1)
        let count = hasAlpha ? 4 : 3
        var channels: Array<Double> = []
        for index in 0..<count {
            let shift = UInt64(count - 1 - index) * width
            channels.append(Double((value >> shift) & ((1 << width) - 1)) / maximum)
        }
        return Color(.sRGB, red: channels[0], green: channels[1], blue: channels[2], opacity: hasAlpha ? channels[3] : 1)
    }

    private static func functional(_ value: String) -> Color? {
        guard let open = value.firstIndex(of: "("), value.hasSuffix(")") else { return nil }
        let name = value[..<open].trimmingCharacters(in: .whitespaces)
        let body = value[value.index(after: open)..<value.index(before: value.endIndex)]
        let halves = body.split(separator: "/", omittingEmptySubsequences: false)
        guard halves.count <= 2 else { return nil }
        var arguments = halves[0].split(whereSeparator: { $0 == " " || $0 == "," }).map(String.init)
        var alpha = halves.count == 2 ? halves[1].trimmingCharacters(in: .whitespaces) : nil
        let space = name == "color" && !arguments.isEmpty ? arguments.removeFirst() : nil
        if alpha == nil, arguments.count == 4 { alpha = arguments.removeLast() }
        guard arguments.count == 3, let opacity = alpha.map({ fraction($0, scale: 1) }) ?? 1 else { return nil }
        let first = arguments[0]
        let second = arguments[1]
        let third = arguments[2]
        switch name {
        case "rgb", "rgba":
            guard let red = fraction(first, scale: 255), let green = fraction(second, scale: 255),
                let blue = fraction(third, scale: 255)
            else { return nil }
            return Color(.sRGB, red: red, green: green, blue: blue, opacity: opacity)
        case "hsl", "hsla":
            guard let hue = angle(first), let saturation = fraction(second, scale: 100),
                let lightness = fraction(third, scale: 100)
            else { return nil }
            let channels = rgb(hue: hue, saturation: saturation, lightness: lightness)
            return Color(.sRGB, red: channels[0], green: channels[1], blue: channels[2], opacity: opacity)
        case "hwb":
            guard let hue = angle(first), let white = fraction(second, scale: 100), let black = fraction(third, scale: 100)
            else { return nil }
            let channels = hwb(hue: hue, white: white, black: black)
            return Color(.sRGB, red: channels[0], green: channels[1], blue: channels[2], opacity: opacity)
        case "lab":
            guard let lightness = number(first, percent: 100), let a = number(second, percent: 125),
                let b = number(third, percent: 125)
            else { return nil }
            return linear(lab(lightness: lightness, a: a, b: b), opacity: opacity)
        case "lch":
            guard let lightness = number(first, percent: 100), let chroma = number(second, percent: 150),
                let hue = angle(third)
            else { return nil }
            let radians = hue * .pi / 180
            return linear(lab(lightness: lightness, a: chroma * cos(radians), b: chroma * sin(radians)), opacity: opacity)
        case "oklab":
            guard let lightness = number(first, percent: 1), let a = number(second, percent: 0.4),
                let b = number(third, percent: 0.4)
            else { return nil }
            return linear(oklab(lightness: lightness, a: a, b: b), opacity: opacity)
        case "oklch":
            guard let lightness = number(first, percent: 1), let chroma = number(second, percent: 0.4),
                let hue = angle(third)
            else { return nil }
            let radians = hue * .pi / 180
            return linear(oklab(lightness: lightness, a: chroma * cos(radians), b: chroma * sin(radians)), opacity: opacity)
        case "color":
            guard let red = number(first, percent: 1), let green = number(second, percent: 1),
                let blue = number(third, percent: 1)
            else { return nil }
            switch space {
            case "srgb": return Color(.sRGB, red: red, green: green, blue: blue, opacity: opacity)
            case "srgb-linear": return Color(.sRGBLinear, red: red, green: green, blue: blue, opacity: opacity)
            case "display-p3": return Color(.displayP3, red: red, green: green, blue: blue, opacity: opacity)
            default: return nil
            }
        default:
            return nil
        }
    }

    private static func number(_ text: String, percent base: Double) -> Double? {
        if text == "none" { return 0 }
        let value = text.hasSuffix("%") ? Double(text.dropLast()).map { $0 / 100 * base } : Double(text)
        return value.flatMap { $0.isFinite ? $0 : nil }
    }

    private static func fraction(_ text: String, scale: Double) -> Double? {
        let value = text.hasSuffix("%") ? number(text, percent: 1) : number(text, percent: 1).map { $0 / scale }
        return value.map { min(max($0, 0), 1) }
    }

    private static func angle(_ text: String) -> Double? {
        let units: Array<(suffix: String, degrees: Double)> = [
            ("deg", 1), ("grad", 0.9), ("rad", 180 / .pi), ("turn", 360),
        ]
        for unit in units where text.hasSuffix(unit.suffix) {
            return number(String(text.dropLast(unit.suffix.count)), percent: 1).map { $0 * unit.degrees }
        }
        return number(text, percent: 1)
    }

    private static func linear(_ channels: Array<Double>, opacity: Double) -> Color {
        Color(.sRGBLinear, red: channels[0], green: channels[1], blue: channels[2], opacity: opacity)
    }

    static func hwb(hue: Double, white: Double, black: Double) -> Array<Double> {
        guard white + black < 1 else { return Array(repeating: white / (white + black), count: 3) }
        return rgb(hue: hue, saturation: 1, lightness: 0.5).map { $0 * (1 - white - black) + white }
    }

    static func lab(lightness: Double, a: Double, b: Double) -> Array<Double> {
        let epsilon = 216.0 / 24389
        let kappa = 24389.0 / 27
        let fy = (lightness + 16) / 116
        let fx = fy + a / 500
        let fz = fy - b / 200
        let inverse = { (f: Double) in f * f * f > epsilon ? f * f * f : (116 * f - 16) / kappa }
        let xyz = [
            inverse(fx) * 0.3457 / 0.3585,
            lightness > kappa * epsilon ? fy * fy * fy : lightness / kappa,
            inverse(fz) * (1 - 0.3457 - 0.3585) / 0.3585,
        ]
        let d65 = multiply(
            [
                [0.955473421488075, -0.02309845494876471, 0.06325924320057072],
                [-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
                [0.012314014864481998, -0.020507649298898964, 1.330365926242124],
            ], xyz)
        return multiply(
            [
                [3.2409699419045226, -1.537383177570094, -0.4986107602930034],
                [-0.9692436362808796, 1.8759675015077202, 0.04155505740717559],
                [0.05563007969699366, -0.20397695888897652, 1.0569715142428786],
            ], d65)
    }

    static func oklab(lightness: Double, a: Double, b: Double) -> Array<Double> {
        let cone = multiply(
            [
                [1, 0.3963377773761749, 0.2158037573099136],
                [1, -0.1055613458156586, -0.0638541728258133],
                [1, -0.0894841775298119, -1.2914855480194092],
            ], [lightness, a, b]
        ).map { $0 * $0 * $0 }
        return multiply(
            [
                [4.0767416621, -3.3077115913, 0.2309699292],
                [-1.2684380046, 2.6097574011, -0.3413193965],
                [-0.0041960863, -0.7034186147, 1.7076147010],
            ], cone)
    }

    private static func multiply(_ matrix: Array<Array<Double>>, _ vector: Array<Double>) -> Array<Double> {
        matrix.map { row in
            var sum = 0.0
            for (weight, value) in zip(row, vector) { sum += weight * value }
            return sum
        }
    }

    static func rgb(hue: Double, saturation: Double, lightness: Double) -> Array<Double> {
        let chroma = (1 - abs(2 * lightness - 1)) * saturation
        let sector = (hue.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360) / 60
        let second = chroma * (1 - abs(sector.truncatingRemainder(dividingBy: 2) - 1))
        let channels: Array<Double> =
            switch Int(sector) {
            case 0: [chroma, second, 0]
            case 1: [second, chroma, 0]
            case 2: [0, chroma, second]
            case 3: [0, second, chroma]
            case 4: [second, 0, chroma]
            default: [chroma, 0, second]
            }
        let offset = lightness - chroma / 2
        return channels.map { $0 + offset }
    }

    private static func material(_ name: String) -> AnyShapeStyle? {
        switch name {
        case "ultraThinMaterial": AnyShapeStyle(.ultraThinMaterial)
        case "thinMaterial": AnyShapeStyle(.thinMaterial)
        case "regularMaterial": AnyShapeStyle(.regularMaterial)
        case "thickMaterial": AnyShapeStyle(.thickMaterial)
        case "ultraThickMaterial": AnyShapeStyle(.ultraThickMaterial)
        case "bar": AnyShapeStyle(.bar)
        default: nil
        }
    }

    private static func hierarchical(_ name: String) -> AnyShapeStyle? {
        switch name {
        case "primary": AnyShapeStyle(.primary)
        case "secondary": AnyShapeStyle(.secondary)
        case "tertiary": AnyShapeStyle(.tertiary)
        case "quaternary": AnyShapeStyle(.quaternary)
        case "quinary": AnyShapeStyle(.quinary)
        default: nil
        }
    }

    private static func gradient(_ options: [String: JSONValue]) -> AnyShapeStyle? {
        if let stops = options["linear"].flatMap(gradient) {
            return AnyShapeStyle(
                LinearGradient(
                    gradient: stops,
                    startPoint: UnitPoint(anchor: options["start"]?.string) ?? .top,
                    endPoint: UnitPoint(anchor: options["end"]?.string) ?? .bottom
                ))
        }
        if let stops = options["radial"].flatMap(gradient) {
            return AnyShapeStyle(
                RadialGradient(
                    gradient: stops,
                    center: UnitPoint(anchor: options["center"]?.string) ?? .center,
                    startRadius: options["startRadius"]?.number ?? 0,
                    endRadius: options["endRadius"]?.number ?? 100
                ))
        }
        if let stops = options["angular"].flatMap(gradient) {
            return AnyShapeStyle(
                AngularGradient(
                    gradient: stops,
                    center: UnitPoint(anchor: options["center"]?.string) ?? .center,
                    startAngle: .degrees(options["startAngle"]?.number ?? 0),
                    endAngle: .degrees(options["endAngle"]?.number ?? 360)
                ))
        }
        return nil
    }

    private static func gradient(_ value: JSONValue) -> Gradient? {
        guard case let .array(items) = value, !items.isEmpty else { return nil }
        var stops: Array<Gradient.Stop> = []
        for (index, item) in items.enumerated() {
            let fallback = items.count == 1 ? 0 : Double(index) / Double(items.count - 1)
            switch item {
            case let .string(name):
                guard let color = color(name) else { return nil }
                stops.append(Gradient.Stop(color: color, location: fallback))
            case let .object(stop):
                guard let color = color(stop["color"]?.string) else { return nil }
                stops.append(Gradient.Stop(color: color, location: stop["location"]?.number ?? fallback))
            default:
                return nil
            }
        }
        return Gradient(stops: stops)
    }

    private static func system(_ name: String) -> Color? {
        #if canImport(UIKit) && !os(watchOS)
            let color: UIColor? =
                switch name {
                case "systemBackground": .systemBackground
                case "secondarySystemBackground": .secondarySystemBackground
                case "tertiarySystemBackground": .tertiarySystemBackground
                case "systemGroupedBackground": .systemGroupedBackground
                case "secondarySystemGroupedBackground": .secondarySystemGroupedBackground
                case "tertiarySystemGroupedBackground": .tertiarySystemGroupedBackground
                case "label": .label
                case "secondaryLabel": .secondaryLabel
                case "tertiaryLabel": .tertiaryLabel
                case "quaternaryLabel": .quaternaryLabel
                case "placeholderText": .placeholderText
                case "separator": .separator
                case "opaqueSeparator": .opaqueSeparator
                case "link": .link
                case "systemFill": .systemFill
                case "secondarySystemFill": .secondarySystemFill
                case "tertiarySystemFill": .tertiarySystemFill
                case "quaternarySystemFill": .quaternarySystemFill
                case "systemGray": .systemGray
                case "systemGray2": .systemGray2
                case "systemGray3": .systemGray3
                case "systemGray4": .systemGray4
                case "systemGray5": .systemGray5
                case "systemGray6": .systemGray6
                default: nil
                }
        #elseif canImport(AppKit)
            let color: NSColor? =
                switch name {
                case "systemBackground", "systemGroupedBackground": .windowBackgroundColor
                case "secondarySystemBackground", "secondarySystemGroupedBackground", "tertiarySystemBackground",
                    "tertiarySystemGroupedBackground":
                    .controlBackgroundColor
                case "label": .labelColor
                case "secondaryLabel": .secondaryLabelColor
                case "tertiaryLabel": .tertiaryLabelColor
                case "quaternaryLabel": .quaternaryLabelColor
                case "placeholderText": .placeholderTextColor
                case "separator", "opaqueSeparator": .separatorColor
                case "link": .linkColor
                case "systemFill", "secondarySystemFill", "tertiarySystemFill", "quaternarySystemFill": .quaternaryLabelColor
                case "systemGray", "systemGray2", "systemGray3", "systemGray4", "systemGray5", "systemGray6": .systemGray
                default: nil
                }
        #else
            return nil
        #endif
        return color.map { Color($0) }
    }

    private static let cssNames = cssTable()

    private static func cssTable() -> [String: UInt32] {
        let table = """
            aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4
            black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0
            chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff
            darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9
            darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000
            darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f
            darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969
            dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc
            ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080
            honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa
            lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff
            lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1
            lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899
            lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000
            mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371
            mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585
            midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080
            oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa
            palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f
            pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f
            royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee
            sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa
            springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0
            violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32
            """
        let words = table.split(whereSeparator: \.isWhitespace)
        var colors: [String: UInt32] = [:]
        for index in stride(from: 0, to: words.count - 1, by: 2) {
            if let value = UInt32(words[index + 1], radix: 16) { colors[String(words[index])] = value }
        }
        return colors
    }
}
