import SwiftUI
import Testing

@testable import SvelteNative

struct PresentationTests {
    @Test func readsDetents() {
        #expect(Presenting.detents([:]) == [.large])
        #expect(
            Presenting.detents([
                "detents": .array([.string("medium"), .object(["fraction": .number(0.25)]), .object(["points": .number(300)])])
            ])
                == [.medium, .fraction(0.25), .height(300)])
        #expect(Presenting.detents(["detents": .array([.string("tiny"), .number(0.5), .object(["points": .number(-1)])])]) == [.large])
        #expect(Presenting.detent(.object(["fraction": .number(1)])) == .fraction(1))
        #expect(Presenting.detent(.object(["points": .number(1)])) == .height(1))
        #expect(Presenting.detent(.object(["fraction": .number(1.5)])) == nil)
        #expect(Presenting.detent(.object(["fraction": .number(0)])) == nil)
    }

    @Test func readsVisibilityOptions() {
        #expect(Bars.visibility(.string("visible")) == .visible)
        #expect(Bars.visibility(.bool(false)) == .hidden)
        #expect(Bars.visibility(.string("automatic")) == .automatic)
        #expect(Bars.visibility(.string("bogus")) == nil)
        #expect(Bars.visibility(nil) == nil)
    }

    @Test func readsBackgroundInteraction() {
        let describe = { (value: JSONValue?) in String(describing: Presenting.backgroundInteraction(value)) }
        #expect(describe(.bool(true)) == String(describing: PresentationBackgroundInteraction.enabled))
        #expect(describe(.string("disabled")) == String(describing: PresentationBackgroundInteraction.disabled))
        #expect(describe(.string("")) == String(describing: PresentationBackgroundInteraction.enabled))
        #expect(describe(.string("false")) == String(describing: PresentationBackgroundInteraction.disabled))
        #expect(describe(.string("medium")) == String(describing: PresentationBackgroundInteraction.enabled(upThrough: .medium)))
        #expect(describe(nil) == String(describing: PresentationBackgroundInteraction.automatic))
        #expect(describe(.bool(true)) != describe(.bool(false)))
        #expect(describe(.string("medium")) != describe(.string("large")))
    }

    @Test func readsContentInteractionAndSizing() {
        #expect(Presenting.contentInteraction("scrolls") == .scrolls)
        #expect(Presenting.contentInteraction("resizes") == .resizes)
        #expect(Presenting.contentInteraction("automatic") == .automatic)
        #expect(Presenting.contentInteraction(nil) == .automatic)
        #expect(Presenting.sizing("form") == .form)
        #expect(Presenting.sizing("page") == .page)
        #expect(Presenting.sizing("fitted") == .fitted)
        #expect(Presenting.sizing("bogus") == nil)
        #expect(Presenting.sizing(nil) == nil)
    }

    @Test func readsTheDialogStyleAndHowItCloses() {
        #expect(Presenting.style([:]) == "sheet")
        #expect(Presenting.style(["presentation": .string("full-screen")]) == "full-screen")
        #expect(Presenting.style(["presentation": .string("popover")]) == "popover")
        #expect(Presenting.style(["role": .string("alertdialog")]) == "alert")
        #expect(Presenting.style(["role": .string("alertdialog"), "presentation": .string("sheet")]) == "actions")
        #expect(Presenting.isClosable([:]))
        #expect(!Presenting.isClosable(["closedby": .string("none")]))
        #expect(!Presenting.confirmsDismissal([:]))
        #expect(Presenting.confirmsDismissal(["confirmdismiss": .string("")]))
        #expect(!Presenting.confirmsDismissal(["confirmdismiss": .bool(false)]))
        #expect(!Presenting.confirmsDismissal(["confirmdismiss": .bool(true), "closedby": .string("none")]))
    }

    @Test func readsAdaptationsAndEdges() {
        for name in ["automatic", "none", "popover", "sheet", "fullScreenCover"] {
            #expect(Presenting.adaptation(name) != nil)
        }
        #expect(Presenting.adaptation("bogus") == nil)
        #expect(Presenting.edge("top") == .top)
        #expect(Presenting.edge("trailing") == .trailing)
        #expect(Presenting.edge(nil) == nil)
    }

    @Test func hostsPopoversOnceAChildNeedsOne() {
        let row = Node(id: 0, kind: .element, name: "button", text: "")
        #expect(!row.hostsPresentations)
        let popover = Node(id: 1, kind: .element, name: "dialog", text: "")
        popover.setOwnAttributes(["presentation": .string("popover")])
        row.children = [popover]
        #expect(row.hostsPresentations)
        #expect(row.renderedChildren.isEmpty)
        #expect(row.attachment("dialog") === popover)
        row.children = []
        #expect(row.hostsPresentations)
        for name in ["sn-screen", "sn-tab", "dialog", "sn-inspector"] {
            #expect(Node(id: 2, kind: .element, name: name, text: "").hostsPresentations)
        }
        #expect(Node(id: 3, kind: .fragment, name: "", text: "").hostsPresentations)
        let button = Node(id: 4, kind: .element, name: "button", text: "")
        let actions = Node(id: 5, kind: .element, name: "dialog", text: "")
        actions.setOwnAttributes(["role": .string("alertdialog"), "presentation": .string("sheet")])
        button.children = [actions]
        #expect(button.hostsPresentations)
        let stack = Node(id: 6, kind: .element, name: "vstack", text: "")
        stack.children = [Node(id: 7, kind: .element, name: "dialog", text: "")]
        #expect(!stack.hostsPresentations)
        for (index, name) in ["fileimporter", "fileexporter", "photospicker"].enumerated() {
            let anchor = Node(id: 10 + index * 2, kind: .element, name: "button", text: "")
            let picker = Node(id: 11 + index * 2, kind: .element, name: name, text: "")
            anchor.children = [picker]
            #expect(anchor.hostsPresentations)
            #expect(anchor.renderedChildren.isEmpty)
            #expect(anchor.attachment(name) === picker)
        }
    }

    @Test func hostsTheInspectorOnceOneIsPresented() {
        let host = Node(id: 0, kind: .element, name: "dialog", text: "")
        #expect(!host.hostsInspector)
        host.presented = [Node(id: 1, kind: .element, name: "dialog", text: "")]
        #expect(!host.hostsInspector)
        host.presented = [Node(id: 2, kind: .element, name: "sn-inspector", text: "")]
        host.presented = []
        #expect(host.hostsInspector)
        #expect(Node(id: 3, kind: .element, name: "sn-screen", text: "").hostsInspector)
    }

    @Test func queuesSiblingPresentationsOfOneKindInOrder() {
        let dialog = { (id: Int, attributes: [String: JSONValue]) in
            let node = Node(id: id, kind: .element, name: "dialog", text: "")
            node.setOwnAttributes(attributes.merging(["open": .bool(true)]) { $1 })
            return node
        }
        let first = dialog(1, [:])
        let alert = dialog(2, ["role": .string("alertdialog")])
        let second = dialog(3, [:])
        let third = dialog(4, [:])
        let cover = dialog(5, ["presentation": .string("full-screen")])
        let closed = Node(id: 6, kind: .element, name: "dialog", text: "")
        let popover = dialog(7, ["presentation": .string("popover")])
        #expect(Presenting.waiting([first, alert, second, third, cover, popover]).map(\.id) == [3, 4])
        #expect(Presenting.waiting([alert, closed, second, third]).map(\.id) == [4])
        #expect(Presenting.waiting([first, alert, cover]).isEmpty)
    }

    @Test func joinsMessageText() {
        let dialog = Node(id: 0, kind: .element, name: "dialog", text: "")
        let first = Node(id: 1, kind: .element, name: "p", text: "")
        first.children = [Node(id: 2, kind: .text, name: "", text: "This can't\n   be undone.")]
        let second = Node(id: 3, kind: .element, name: "p", text: "")
        second.children = [Node(id: 4, kind: .text, name: "", text: "Really?")]
        dialog.children = [first, Node(id: 5, kind: .element, name: "button", text: ""), second]
        #expect(Presenting.message(dialog) == "This can't be undone.\nReally?")
    }
}
