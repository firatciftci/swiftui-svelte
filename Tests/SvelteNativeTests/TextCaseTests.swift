import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
struct TextCaseTests {
    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node>) -> Node {
        let node = Node(id: 0, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func text(_ value: String) -> Node {
        Node(id: 0, kind: .text, name: "", text: value)
    }

    private func width(_ node: Node) throws -> Int {
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: node)).fixedSize())
        renderer.scale = 1
        return try #require(renderer.cgImage).width
    }

    @Test func capitalizesTheFirstLetterOfEachWord() {
        #expect(Styles.capitalized("hello wide  world") == "Hello Wide  World")
        #expect(Styles.capitalized("don't stop") == "Don't Stop")
        #expect(Styles.capitalized("iPhone and\nmore") == "IPhone And\nMore")
    }

    @Test func capitalizesAcrossSpansAndKeepsTheirStyles() {
        let node = element(
            "span", ["textcase": .string("capitalize")],
            [text("hello "), element("b", [:], [text("big")]), text(" world")])
        let string = Styles.attributedString(node, dynamicTypeSize: .large)
        #expect(String(string.characters) == "Hello Big World")
        #expect(string.runs.count == 3)
        let plain = element("span", ["textcase": .string("capitalize")], [text("plain words")])
        let inherited = Styles.attributedString(
            plain, base: TextBase().merged(["textcase": .string("capitalize")]), dynamicTypeSize: .large)
        #expect(String(inherited.characters) == "Plain Words")
        let reset = TextBase().merged(["textcase": .string("capitalize")]).merged(["textcase": .string("none")])
        #expect(!reset.isCapitalized)
    }

    @Test func drawsUppercaseAndLowercaseAndInheritsThem() throws {
        let plain = try width(element("span", [:], [text("Swift words")]))
        let upper = try width(element("span", ["textcase": .string("uppercase")], [text("Swift words")]))
        let lower = try width(element("span", ["textcase": .string("lowercase")], [text("SWIFT WORDS")]))
        let shouting = try width(element("span", [:], [text("SWIFT WORDS")]))
        let inherited = try width(
            element("sn:column", ["textcase": .string("uppercase")], [element("span", [:], [text("Swift words")])]))
        let reset = try width(
            element(
                "sn:column", ["textcase": .string("uppercase")],
                [element("span", ["textcase": .string("none")], [text("Swift words")])]))
        #expect(upper > plain + 10)
        #expect(abs(upper - shouting) <= 1)
        #expect(lower < shouting - 10)
        #expect(abs(inherited - upper) <= 1)
        #expect(abs(reset - plain) <= 1)
    }
}
