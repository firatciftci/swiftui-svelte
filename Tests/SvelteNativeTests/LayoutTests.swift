import SwiftUI
import Testing

@testable import SvelteNative

struct LayoutTests {
    @Test func readsAxes() {
        #expect(LayoutOptions.axes(.string("vertical")) == .vertical)
        #expect(LayoutOptions.axes(nil) == [.horizontal, .vertical])
    }

    @Test func keepsTitlesOutOfGroupContent() {
        let row = Node(id: 2, kind: .element, name: "span", text: "")
        for (name, slot) in [("fieldset", "legend"), ("details", "summary"), ("sn-control-group", "label")] {
            let title = Node(id: 1, kind: .element, name: slot, text: "")
            let group = Node(id: 0, kind: .element, name: name, text: "")
            group.children = [title, row]
            #expect(group.renderedChildren.map(\.id) == [2])
            #expect(group.attachment(slot) === title)
        }
    }

    @Test func readsPadding() {
        #expect(Styles.padding(.string("")) == 16)
        #expect(Styles.padding(.bool(true)) == 16)
        #expect(Styles.padding(.number(8)) == 8)
        #expect(Styles.padding(.string("12")) == 12)
        #expect(Styles.padding(.string("false")) == 0)
        #expect(Styles.padding(.bool(false)) == 0)
        #expect(Styles.padding(.number(-4)) == -4)
        #expect(Styles.padding(nil) == 0)
    }
}
