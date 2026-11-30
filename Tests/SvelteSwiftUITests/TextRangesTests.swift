import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct TextRangesTests {
    private func range(_ start: Double, _ end: Double) -> JSONValue {
        ["start": .number(start), "end": .number(end)]
    }

    @Test func roundTripsARangeInJavaScriptOffsets() throws {
        let text = "héllo wörld"
        let selection = try #require(TextRanges.selection(range(1, 5), in: text))
        #expect(TextRanges.payload(selection, in: text) == range(1, 5))
        guard case let .selection(indices) = selection.indices else {
            Issue.record("Expected one range")
            return
        }
        #expect(text[indices] == "éllo")
    }

    @Test func countsUTF16UnitsLikeJavaScript() throws {
        let text = "a👍🏽b"
        let selection = try #require(TextRanges.selection(range(5, 5), in: text))
        #expect(TextRanges.payload(selection, in: text) == range(5, 5))
        guard case let .selection(indices) = selection.indices else {
            Issue.record("Expected one range")
            return
        }
        #expect(text[indices.lowerBound...] == "b")
    }

    @Test func movesAnOffsetInsideACharacterToTheCharacterStart() throws {
        let text = "a👍🏽b"
        let selection = try #require(TextRanges.selection(range(2, 3), in: text))
        #expect(TextRanges.payload(selection, in: text) == range(1, 1))
    }

    @Test func clampsAndOrdersTheOffsets() throws {
        let text = "hello"
        let past = try #require(TextRanges.selection(range(3, 99), in: text))
        #expect(TextRanges.payload(past, in: text) == range(3, 5))
        let reversed = try #require(TextRanges.selection(range(4, -2), in: text))
        #expect(TextRanges.payload(reversed, in: text) == range(0, 4))
    }

    @Test func readsAnInsertionPoint() {
        let text = "hello"
        #expect(TextRanges.payload(TextSelection(insertionPoint: text.index(text.startIndex, offsetBy: 2)), in: text) == range(2, 2))
        #expect(TextRanges.payload(nil, in: text) == nil)
    }

    @Test func ignoresAnythingButARange() {
        #expect(TextRanges.selection(nil, in: "hello") == nil)
        #expect(TextRanges.selection(.string("all"), in: "hello") == nil)
        #expect(TextRanges.selection(["start": .number(1)], in: "hello") == nil)
    }
}
