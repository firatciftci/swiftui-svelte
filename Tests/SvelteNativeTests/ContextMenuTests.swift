import Testing

@testable import SvelteNative

@MainActor
struct ContextMenuTests {
    private func element(_ name: String, _ children: Array<Node> = [], id: Int = 0, slot: String? = nil) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        if let slot { node.setOwnAttribute("slot", .string(slot)) }
        node.children = children
        return node
    }

    @Test func keepsTheMenuAndItsSlottedPreviewOutOfTheContent() {
        let preview = element("sn:column", [element("p")], id: 3, slot: "preview")
        let menu = element("sn-context-menu", [element("button"), element("hr"), preview], id: 2)
        let row = element("sn:row", [element("toggle"), menu])
        #expect(row.renderedChildren.map(\.name) == ["toggle"])
        #expect(row.attachment("sn-context-menu") === menu)
        #expect(menu.renderedChildren.map(\.name) == ["button", "hr"])
        #expect(menu.slotted("preview") === preview)
        #expect(menu.slotted("label") == nil)
        #expect(ModifierSet.byAttachment["sn-context-menu"] == .attachments)
    }
}
