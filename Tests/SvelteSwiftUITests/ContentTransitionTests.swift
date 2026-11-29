import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct ContentTransitionTests {
    private func text(_ content: String) -> Node {
        let node = Node(id: 1, kind: .element, name: "txt", text: "")
        node.children = [Node(id: 2, kind: .text, name: "", text: content)]
        return node
    }

    @Test func rollsTheDigitsTowardTheNewValueOfANumber() {
        #expect(ContentTransitions.transition(.string("numeric"), for: text("42")) == .numericText(value: 42))
        #expect(ContentTransitions.transition(.string("numeric"), for: text(" 1,250 ")) == .numericText(value: 1250))
        #expect(ContentTransitions.transition(.string("numeric"), for: text("12 items")) == .numericText(value: 12))
        #expect(ContentTransitions.transition(.string("numeric"), for: text("Item three")) == .numericText())
    }

    @Test func readsEveryKindOfContentTransition() {
        let node = text("Hello")
        #expect(ContentTransitions.transition(.string("identity"), for: node) == .identity)
        #expect(ContentTransitions.transition(.string("opacity"), for: node) == .opacity)
        #expect(ContentTransitions.transition(.string("interpolate"), for: node) == .interpolate)
        #expect(ContentTransitions.transition(.string("symbol"), for: node) == .symbolEffect(.replace))
        #expect(ContentTransitions.transition(.string("sideways"), for: node) == nil)
        #expect(ContentTransitions.transition(nil, for: node) == nil)
    }

    @Test func watchesTheTextAndTheSymbolNameOfTheElement() {
        #expect(ContentTransitions.content(of: text("42")) == "42")
        let symbol = Node(id: 3, kind: .element, name: "sfsymbol", text: "")
        symbol.setOwnAttributes(["name": .string("star")])
        #expect(ContentTransitions.content(of: symbol) == "star")
    }
}
