import SwiftUI
import Testing

@testable import SvelteNative

struct PaletteTests {
    private func srgb(_ red: Double, _ green: Double, _ blue: Double, _ opacity: Double = 1) -> Color {
        Color(.sRGB, red: red, green: green, blue: blue, opacity: opacity)
    }

    @Test func readsNamedAndHexColors() {
        #expect(Palette.color("blue") == .blue)
        #expect(Palette.color(" clear ") == .clear)
        #expect(Palette.color("#ff0000") == srgb(1, 0, 0))
        #expect(Palette.color("#F00") == srgb(1, 0, 0))
        #expect(Palette.color("#0000ff80") == srgb(0, 0, 1, 128 / 255))
        #expect(Palette.color("#f008") == srgb(1, 0, 0, 8 / 15))
        #expect(Palette.color("#12345") == nil)
        #expect(Palette.color("#zzzzzz") == nil)
        #expect(Palette.color(nil) == nil)
        #expect(Palette.color("") == nil)
        #expect(Palette.color("chartreuse-ish") == nil)
    }

    @Test func readsCSSColorFunctions() {
        #expect(Palette.color("rgb(255 0 0)") == srgb(1, 0, 0))
        #expect(Palette.color("rgba(0, 255, 0, 0.5)") == srgb(0, 1, 0, 0.5))
        #expect(Palette.color("rgb(0 0 255 / 25%)") == srgb(0, 0, 1, 0.25))
        #expect(Palette.color("RGB(100%, 0%, 0%)") == srgb(1, 0, 0))
        #expect(Palette.color("hsl(120 100% 50%)") == srgb(0, 1, 0))
        #expect(Palette.color("hsl(240deg, 100%, 50%, 0.5)") == srgb(0, 0, 1, 0.5))
        #expect(Palette.color("rgb(1 2)") == nil)
        #expect(Palette.color("hsl(inf 50% 50%)") == nil)
        #expect(Palette.color("hsl(nan, 50%, 50%)") == nil)
    }

    private func channels(_ text: String) -> Array<Double>? {
        guard let color = Palette.color(text) else { return nil }
        let resolved = color.resolve(in: EnvironmentValues())
        return [resolved.red, resolved.green, resolved.blue, resolved.opacity].map(Double.init)
    }

    private func expect(_ text: String, _ expected: Array<Double>, sourceLocation: SourceLocation = #_sourceLocation) {
        guard let actual = channels(text) else {
            Issue.record("\(text) isn't a color.", sourceLocation: sourceLocation)
            return
        }
        let isClose = zip(actual, expected + [1].suffix(4 - expected.count)).allSatisfy { abs($0 - $1) < 0.006 }
        #expect(isClose, "\(text) is \(actual), not \(expected).", sourceLocation: sourceLocation)
    }

    @Test func readsOneColorForEachAppearanceFromLightDark() throws {
        let color = try #require(Palette.color("light-dark(rgb(0, 0, 0, 0.15), rgb(255 255 255 / 50%))"))
        var light = EnvironmentValues()
        light.colorScheme = .light
        var dark = EnvironmentValues()
        dark.colorScheme = .dark
        let day = color.resolve(in: light)
        let night = color.resolve(in: dark)
        #expect(abs(day.red) < 0.01 && abs(day.opacity - 0.15) < 0.01, "\(day)")
        #expect(abs(night.red - 1) < 0.01 && abs(night.opacity - 0.5) < 0.01, "\(night)")
        #expect(Palette.color("LIGHT-DARK(white, #000)") != nil)
        #expect(Palette.color("light-dark(red)") == nil)
        #expect(Palette.color("light-dark(red, nope)") == nil)
        #expect(Palette.color("light-dark(red, blue, green)") == nil)
        #expect(Palette.color("light-dark(rgb(0 0 0), blue") == nil)
    }

    @Test func readsCSSNamedColorsAfterTheSwiftUIAndSystemNames() {
        expect("crimson", [220 / 255, 20 / 255, 60 / 255])
        expect("RebeccaPurple", [102 / 255, 51 / 255, 153 / 255])
        expect("steelblue", [70 / 255, 130 / 255, 180 / 255])
        #expect(Palette.color("red") == .red)
        #expect(Palette.color("gray") == .gray)
        #expect(Palette.color("RED") == .red)
        #expect(Palette.color("transparent") == .clear)
        #expect(Palette.color("Transparent") == .clear)
        #expect(Palette.style(.string("crimson")) != nil)
        #expect(Palette.style(.string("crimson.gradient")) != nil)
    }

    @Test func readsEveryKindOfStyleString() {
        let values = [
            "blue", "pink", "clear", "accent",
            "systemBackground", "secondaryLabel", "separator", "systemGray4",
            "crimson", "steelblue", "rebeccapurple", "transparent",
            "#f80", "#f808", "#ff8800", "#ff880080",
            "rgb(255 62 0 / 50%)", "rgba(255, 62, 0, 0.5)", "hsl(14 100% 50%)", "hsla(14, 100%, 50%, 0.5)", "hwb(14 0% 0%)",
            "lab(56 66 70)", "lch(56 96 47)", "oklab(0.66 0.17 0.14)", "oklch(66% 0.22 40)", "color(display-p3 1 0.25 0)",
            "light-dark(#00000026, #ffffff40)", "light-dark(white, systemGray6)",
            "primary", "secondary", "tertiary", "quaternary", "quinary",
            "ultraThinMaterial", "thinMaterial", "regularMaterial", "thickMaterial", "ultraThickMaterial", "bar",
            "blue.gradient", "#3366ff.gradient",
        ]
        for value in values { #expect(Palette.style(.string(value)) != nil, "\(value)") }
    }

    @Test func rejectsHexWithASignOrOtherNonHexCharacters() {
        for text in ["#+ab", "#-ab", "#ab+", "#+abcde", "# abc", "#0x1"] { #expect(Palette.color(text) == nil, "\(text)") }
    }

    @Test func readsCSSColorFourFunctions() {
        expect("lab(50% 0 0)", [0.4663, 0.4663, 0.4663])
        expect("lab(54.29 80.8 69.89)", [1, 0, 0])
        expect("lch(54.29% 106.84 40.85)", [1, 0, 0])
        expect("oklab(0.62796 0.22486 0.12585)", [1, 0, 0])
        expect("oklab(62.796% 56.2% 31.5%)", [1, 0, 0])
        expect("oklch(0.62796 0.25768 29.23)", [1, 0, 0])
        expect("oklch(62.796% 0.25768 29.23deg / 50%)", [1, 0, 0, 0.5])
        expect("oklch(0.62796 0.25768 0.51015rad)", [1, 0, 0])
        expect("oklch(0.5 0 none)", [0.3885, 0.3885, 0.3885])
        expect("hwb(120 0% 0%)", [0, 1, 0])
        expect("hwb(0 50% 50%)", [0.5, 0.5, 0.5])
        expect("hwb(0 60% 60% / 0.25)", [0.5, 0.5, 0.5, 0.25])
        expect("hsl(0.5turn 100% 50%)", [0, 1, 1])
        expect("hsl(200grad 100% 50%)", [0, 1, 1])
        expect("color(srgb 1 0 0 / 0.5)", [1, 0, 0, 0.5])
        expect("color(srgb 100% 50% 0%)", [1, 0.5, 0])
        expect("color(srgb-linear 0.214 0.214 0.214)", [0.5, 0.5, 0.5])
        #expect((channels("color(display-p3 1 0 0)")?.first ?? 0) > 1)
        #expect(Palette.color("oklch(0.7 0.4 150)") != nil)
        for text in ["lab(50)", "oklch(a b c)", "color(rec9999 1 0 0)", "hwb(0 10%)", "color(srgb 1 0)", "lch(50 10 10 / x)"] {
            #expect(Palette.color(text) == nil, "\(text)")
        }
    }

    @Test func convertsHSLLikeCSS() {
        let channels = Palette.rgb(hue: 210, saturation: 1, lightness: 0.5)
        for (channel, expected) in zip(channels, [0, 0.5, 1]) { #expect(abs(channel - expected) < 0.0001) }
        #expect(Palette.rgb(hue: -30, saturation: 0, lightness: 0.25) == [0.25, 0.25, 0.25])
    }

    @Test func readsShapeStyles() {
        #expect(Palette.style(.string("regularMaterial")) != nil)
        #expect(Palette.style(.string("tertiary")) != nil)
        #expect(Palette.style(.string("blue.gradient")) != nil)
        #expect(Palette.style(.string("#00ff00")) != nil)
        #expect(Palette.style(.object(["linear": .array([.string("red"), .string("blue")])])) != nil)
        #expect(
            Palette.style(
                .object([
                    "radial": .array([.object(["color": .string("red"), "location": .number(0.2)]), .string("blue")]),
                    "endRadius": .number(40),
                ])) != nil)
        #expect(Palette.style(.object(["angular": .array([.string("red"), .string("nope")])])) == nil)
        #expect(Palette.style(.object(["linear": .array([])])) == nil)
        #expect(Palette.style(.string("nope")) == nil)
        #expect(Palette.style(.number(1)) == nil)
    }

    #if canImport(UIKit)
        @Test func readsSystemColors() {
            #expect(Palette.color("systemBackground") == Color(UIColor.systemBackground))
            #expect(Palette.color("secondaryLabel") == Color(UIColor.secondaryLabel))
        }
    #endif
}
