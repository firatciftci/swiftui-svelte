import SwiftUI
import Testing

@testable import SvelteSwiftUI

struct VectorTests {
    @Test func passesTheRootsPresentationAttributesDownToItsShapes() {
        let svg = Node(id: 1, kind: .element, name: "svg", text: "")
        svg.setOwnAttributes([
            "fill": .string("none"), "stroke": .string("currentColor"), "stroke-width": .number(2),
            "style": .string("stroke-linecap: round"), "viewBox": .string("0 0 24 24"),
        ])
        let style = Vector.rootStyle(Vector.Item(svg))
        #expect(style.fill == nil)
        if case .current = style.stroke {} else { Issue.record("The stroke isn't currentColor.") }
        #expect(style.strokeWidth == 2)
        #expect(style.lineCap == .round)
    }

    @Test func keepsTheDefaultStyleOfARootWithoutPresentationAttributes() {
        let svg = Node(id: 1, kind: .element, name: "svg", text: "")
        svg.setOwnAttributes(["viewBox": .string("0 0 24 24")])
        let style = Vector.rootStyle(Vector.Item(svg))
        if case .color = style.fill {} else { Issue.record("The fill isn't black.") }
        #expect(style.stroke == nil)
    }

    @Test func hidesTheDrawingWhenAriaHiddenIsTrueAsABooleanOrAString() {
        #expect(Vector.isHidden(["aria-hidden": .bool(true)]))
        #expect(Vector.isHidden(["aria-hidden": .string("true")]))
        #expect(!Vector.isHidden(["aria-hidden": .bool(false)]))
        #expect(!Vector.isHidden(["aria-hidden": .string("false")]))
        #expect(!Vector.isHidden([:]))
    }
}
