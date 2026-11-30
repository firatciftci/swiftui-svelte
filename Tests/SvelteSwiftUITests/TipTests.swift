import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct TipTests {
    @Test func readsATipFromItsObject() throws {
        let value: JSONValue = [
            "id": "favorites", "title": "Save favorites", "message": "Tap the star.", "symbol": "star",
            "actions": [["id": "learn", "title": "Learn more"], ["title": "Got it"]], "edge": "bottom",
        ]
        let tip = try #require(NodeTip.parse(value))
        #expect(tip.id == "favorites")
        #expect(tip.heading == "Save favorites")
        #expect(tip.detail == "Tap the star.")
        #expect(tip.symbol == "star")
        #expect(tip.actions.map(\.id) == ["learn", "Got it"])
        #expect(NodeTip.edge(value) == .bottom)
        #expect(!NodeTip.isInvalidated(value))
        #expect(NodeTip.isInvalidated(["id": "favorites", "title": "Save favorites", "invalidated": true]))
    }

    @Test func needsAnIDAndATitle() {
        #expect(NodeTip.parse(["title": "Save favorites"]) == nil)
        #expect(NodeTip.parse(["id": "favorites"]) == nil)
        #expect(NodeTip.parse(nil) == nil)
        #expect(NodeTip.edge(["id": "favorites", "title": "Save"]) == nil)
    }
}
