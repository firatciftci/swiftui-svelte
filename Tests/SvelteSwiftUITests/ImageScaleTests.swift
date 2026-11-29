import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct ImageScaleTests {
    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        let node = Node(id: 0, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func height(_ node: Node) throws -> Int {
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: node)).fixedSize())
        renderer.scale = 1
        return try #require(renderer.cgImage).height
    }

    @Test func scalesSymbolsAndPassesTheScaleDown() throws {
        let star = ["name": JSONValue.string("star.fill")]
        let medium = try height(element("sfsymbol", star))
        let small = try height(element("sfsymbol", star.merging(["imagescale": .string("small")]) { $1 }))
        let large = try height(element("sfsymbol", star.merging(["imagescale": .string("large")]) { $1 }))
        let inherited = try height(element("hstack", ["imagescale": .string("large")], [element("sfsymbol", star)]))
        #expect(small < medium)
        #expect(large > medium)
        #expect(inherited == large)
        let icon = ["symbol": JSONValue.string("star.fill"), "variant": .string("iconOnly")]
        let label = try height(element("labelview", icon))
        let largeLabel = try height(element("labelview", icon.merging(["imagescale": .string("large")]) { $1 }))
        #expect(largeLabel > label)
        #expect(Styles.imageScale("large") == .large)
        #expect(Styles.imageScale("huge") == nil)
    }
}
