import SwiftUI
import Testing

@testable import SvelteNative

struct SlotTests {
    private func element(_ name: String, _ children: Array<Node> = [], id: Int = 0, style: JSONValue? = nil) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        if let style { node.setOwnAttributes(["boxstyle": style]) }
        node.children = children
        return node
    }

    private func names(_ node: Node) -> Array<String> {
        node.renderedChildren.map(\.name)
    }

    @Test func keepsSlotsOutOfTheContentOfTheirParents() {
        let slots = ["header", "footer", "label", "span"]
        #expect(names(element("sn-section", slots.map { element($0) })) == ["label", "span"])
        #expect(names(element("vstack", slots.map { element($0) })) == ["header", "footer", "label", "span"])
    }

    @Test func findsEachSlotByName() {
        let header = element("header", id: 1)
        let footer = element("footer", id: 2)
        let section = element("sn-section", [element("span"), header, footer])
        #expect(section.attachment("header") === header)
        #expect(section.attachment("footer") === footer)
        #expect(section.attachment("sn-section-actions") == nil)
    }

    @Test func keepsSafeAreaInsetsAndLayersOutOfTheContent() {
        let layer = element("div", id: 1, style: [2, 2])
        let card = element("vstack", [element("span"), layer, element("safeareainset"), element("safeareainset")])
        #expect(names(card) == ["span"])
        #expect(names(element("div", [element("span"), layer])) == ["span", "div"])
        #expect(names(element("button", [element("p"), element("img", style: [1, 0, 2, 2])])) == ["p"])
        #expect(names(element("button", [element("img", style: [2, 1])])) == ["img"])
    }

    @Test func alignsLayersLikeSwiftUI() {
        let names = ["top", "bottom", "leading", "trailing", "topLeading", "topTrailing", "bottomLeading", "bottomTrailing"]
        let alignments: Array<Alignment> = [.top, .bottom, .leading, .trailing, .topLeading, .topTrailing, .bottomLeading, .bottomTrailing]
        for (name, alignment) in zip(names, alignments) {
            #expect(Styles.alignment(name) == alignment)
        }
        #expect(Styles.alignment(nil) == .center)
        #expect(Styles.alignment("leadingFirstTextBaseline") == .leadingFirstTextBaseline)
        #expect(Styles.alignment("trailingLastTextBaseline") == .trailingLastTextBaseline)
    }
}
