import Foundation
import SwiftUI

enum TextRanges {
    static func selection(_ value: JSONValue?, in text: String) -> TextSelection? {
        guard case let .object(range) = value, let start = range["start"]?.number, let end = range["end"]?.number else { return nil }
        let first = index(min(start, end), in: text)
        let last = index(max(start, end), in: text)
        return first == last ? TextSelection(insertionPoint: first) : TextSelection(range: first..<last)
    }

    static func payload(_ selection: TextSelection?, in text: String) -> JSONValue? {
        guard let selection else { return nil }
        let range: Range<String.Index>? =
            switch selection.indices {
            case let .selection(range): range
            case let .multiSelection(ranges): ranges.ranges.first
            @unknown default: nil
            }
        guard let range else { return nil }
        return ["start": JSONValue(offset(range.lowerBound, in: text)), "end": JSONValue(offset(range.upperBound, in: text))]
    }

    private static func index(_ offset: Double, in text: String) -> String.Index {
        let length = text.utf16.count
        let clamped = min(max(Int(offset.rounded(.down)), 0), length)
        guard clamped < length else { return text.endIndex }
        return text.rangeOfComposedCharacterSequence(at: text.utf16.index(text.utf16.startIndex, offsetBy: clamped)).lowerBound
    }

    private static func offset(_ index: String.Index, in text: String) -> Int {
        min(index, text.endIndex).utf16Offset(in: text)
    }
}
