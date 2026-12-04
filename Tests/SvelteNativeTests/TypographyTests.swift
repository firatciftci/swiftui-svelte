import Foundation
import SwiftUI
import Testing

@testable import SvelteNative

struct TypographyTests {
    private func text(_ value: String) -> Node {
        Node(id: 0, kind: .text, name: "", text: value)
    }

    private func txt(_ attributes: [String: JSONValue] = [:], _ children: Array<Node>) -> Node {
        let node = Node(id: 0, kind: .element, name: "span", text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    @Test func mapsEveryTextStyleTheSchemaAccepts() throws {
        let known = try String(
            contentsOf: URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../src/known.ts"), encoding: .utf8)
        let start = try #require(known.range(of: "  font: ["))
        let end = try #require(known[start.upperBound...].range(of: "],"))
        let names = known[start.upperBound..<end.lowerBound].matches(of: /"([A-Za-z0-9]+)"/).map { String($0.output.1) }
        #expect(names == TextStyle.allCases.map(\.rawValue))
        #expect(TextStyle.title.font == .title)
        #expect(TextStyle.caption2.font == .caption2)
        #expect(TextStyle.largeTitle.pointSize == 34)
        #expect(TextStyle(.string("bogus")) == nil)
    }

    @Test func numbersOrderedListsFromAnyStartTheListCanHold() {
        #expect(MarkupList.start(nil) == 1)
        #expect(MarkupList.start(.number(3)) == 3)
        #expect(MarkupList.start(.string(" 5 ")) == 5)
        #expect(MarkupList.start(.number(2.7)) == 2)
        #expect(MarkupList.start(.number(-4)) == -4)
        for value: JSONValue in [.string("1e400"), .number(.infinity), .number(.nan), .number(1e30), .string("first")] {
            #expect(MarkupList.start(value) == 1, "\(value)")
        }
    }

    private func run(_ string: AttributedString, _ substring: String) -> AttributedString.Runs.Run? {
        string.runs.first { String(string[$0.range].characters) == substring }
    }

    @Test func fixesTheSizeOfAFontNameWithSize() {
        #expect(
            Styles.font(["fontname": .string("Georgia-Bold"), "size": .number(24)], dynamicTypeSize: .large)
                == .custom("Georgia-Bold", fixedSize: 24))
    }

    @Test func scalesAFontNameWithATextStyle() {
        #expect(
            Styles.font(["fontname": .string("Georgia"), "font": .string("body")], dynamicTypeSize: .large)
                == .custom("Georgia", size: 17, relativeTo: .body))
        #expect(
            Styles.font(["fontname": .string("Georgia"), "font": .string("title")], dynamicTypeSize: .large)
                == .custom("Georgia", size: 28, relativeTo: .title))
        #expect(
            Styles.font(["fontname": .string("Georgia"), "font": .string("title"), "size": .number(30)], dynamicTypeSize: .large)
                == .custom("Georgia", size: 30, relativeTo: .title))
    }

    @Test func fallsBackToBodyForAFontNameAlone() {
        #expect(Styles.font(["fontname": .string("Georgia")], dynamicTypeSize: .large) == .custom("Georgia", size: 17, relativeTo: .body))
    }

    @Test func keepsSystemFontsWhenThereIsNoFontName() {
        #expect(Styles.font(["font": .string("headline")], dynamicTypeSize: .large) == .headline)
        #expect(Styles.font(["size": .number(20)], dynamicTypeSize: .large) == .system(size: 20))
    }

    @Test func passesTheFontNameDownToSpans() throws {
        let string = Styles.attributedString(
            txt(
                ["fontname": .string("Georgia"), "size": .number(20)],
                [text("A"), txt(["fontname": .string("Georgia-Italic")], [text("B")]), txt(["weight": .string("semibold")], [text("C")])]),
            dynamicTypeSize: .large)
        #expect(String(string.characters) == "ABC")
        #expect(try #require(run(string, "B")).swiftUI.font == .custom("Georgia-Italic", fixedSize: 20))
        #expect(try #require(run(string, "C")).swiftUI.font == .custom("Georgia", fixedSize: 20).weight(.semibold))
        #expect(run(string, "A")?.swiftUI.font == nil)
    }

    @Test func keepsTheSpanSizeWhenOnlyTheFontNameChanges() throws {
        let string = Styles.attributedString(
            txt(
                ["size": .number(20)],
                [txt(["fontname": .string("Georgia")], [text("Named")]), txt(["font": .string("title")], [text("Title")])]),
            dynamicTypeSize: .large)
        #expect(try #require(run(string, "Named")).swiftUI.font == .custom("Georgia", fixedSize: 20))
        #expect(try #require(run(string, "Title")).swiftUI.font == .title)
    }

    @Test func keepsTheInheritedFontNameWhenAContainerSetsOnlyASize() {
        var base = TextBase()
        base.fontName = "Georgia"
        base.size = 16
        #expect(Styles.font(["size": .number(24)], inheriting: base, dynamicTypeSize: .large) == .custom("Georgia", fixedSize: 24))
        #expect(
            Styles.font(["size": .number(24), "fontname": .string("Georgia-Bold")], inheriting: base, dynamicTypeSize: .large)
                == .custom("Georgia-Bold", fixedSize: 24))
        #expect(Styles.font(["weight": .string("bold")], inheriting: base, dynamicTypeSize: .large) == nil)
        #expect(Styles.font(["size": .number(24)], inheriting: TextBase(), dynamicTypeSize: .large) == .system(size: 24))
    }

    #if canImport(UIKit)
        @available(iOS 26, visionOS 26, *)
        @Test func scalesAnInlineFontWithFallbacksToTheViewsDynamicTypeSize() throws {
            let span = txt(
                ["fontname": .string("Georgia"), "fontfallbacks": .array([.string("GeezaPro")]), "font": .string("body")],
                [text("Scaled")])
            let string = Styles.attributedString(txt([:], [span]), dynamicTypeSize: .accessibility5)
            let font = try #require(string.runs.first?.swiftUI.font)
            let traits = UITraitCollection(preferredContentSizeCategory: .accessibilityExtraExtraExtraLarge)
            let expected = UIFontMetrics(forTextStyle: .body).scaledValue(for: 17, compatibleWith: traits)
            #expect(abs(font.resolve(in: EnvironmentValues().fontResolutionContext).pointSize - expected) < 0.5)
        }
    #endif

    @Test func cascadesFallbackFontsInOrder() {
        let descriptor = Fonts.descriptor("Georgia", size: 20, fallbacks: ["GeezaPro", "Papyrus"])
        let cascade = descriptor.fontAttributes[.cascadeList] as? Array<PlatformFontDescriptor>
        #expect(cascade?.compactMap(\.postscriptName) == ["GeezaPro", "Papyrus"])
    }
}
