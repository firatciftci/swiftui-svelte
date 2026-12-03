import SwiftUI
import Testing

@testable import SvelteNative

struct ListTests {
    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        let node = Node(id: 0, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    @Test func collectsTagsInRowOrder() {
        let list = element(
            "sn-list", [:],
            [
                element("sn-section", [:], [element("txt", ["tag": .string("b")]), element("txt", ["tag": .number(3)])]),
                element("hstack", ["tag": .string("a")], [element("txt", ["tag": .string("nested")])]),
                element("txt"),
            ])
        #expect(Lists.tags(in: list) == [.string("b"), .number(3), .string("a"), .string("nested")])
    }

    @Test func bindsSelectionWhenEitherTheValueOrTheHandlerIsThere() {
        let listens = JSONValue.array([.string("selectionchange")])
        #expect(Lists.selection(of: element("sn-list")) == .disabled)
        #expect(Lists.selection(of: element("sn-list", ["selection": .string("a")])) == .single)
        #expect(Lists.selection(of: element("sn-list", ["listens": listens])) == .single)
        #expect(Lists.selection(of: element("sn-list", ["multiple": .string("")])) == .multiple)
        #expect(Lists.selection(of: element("sn-list", ["multiple": .bool(true), "selection": .array([])])) == .multiple)
        #expect(Lists.selection(of: element("sn-list", ["multiple": .string("false"), "selection": .string("a")])) == .single)
    }
}
