import SwiftUI

enum RevealWordKey: AttributedStringKey {
    typealias Value = Int
    static let name = "SvelteSwiftUI.revealWord"
}

nonisolated struct RevealWord: TextAttribute {
    let index: Int
}

nonisolated struct TextReveal: Equatable, Sendable {
    enum Unit: String, Sendable {
        case character, word, line
    }

    var progress: Double
    let unit: Unit

    func draw(_ layout: Text.Layout, in context: inout GraphicsContext) {
        guard progress < 1 else {
            for line in layout { context.draw(line) }
            return
        }
        let pieces = pieces(of: layout)
        let reach = progress * Double((pieces.map(\.rank).max() ?? -1) + 1)
        for piece in pieces {
            let opacity = min(max(reach - Double(piece.rank), 0), 1)
            guard opacity > 0 else { continue }
            var faded = context
            faded.opacity = opacity
            faded.draw(piece.slice)
        }
    }

    private func pieces(of layout: Text.Layout) -> Array<(rank: Int, slice: Text.Layout.RunSlice)> {
        var pieces: Array<(rank: Int, slice: Text.Layout.RunSlice)> = []
        var characters: Array<(index: Text.Layout.CharacterIndex?, slice: Text.Layout.RunSlice)> = []
        for (number, line) in layout.enumerated() {
            for run in line {
                let word = run[RevealWord.self]?.index ?? 0
                for slice in run {
                    switch unit {
                    case .character: characters.append((slice.characterIndices.min(), slice))
                    case .word: pieces.append((word, slice))
                    case .line: pieces.append((number, slice))
                    }
                }
            }
        }
        guard unit == .character else { return pieces }
        characters.sort { lhs, rhs in
            guard let right = rhs.index else { return false }
            guard let left = lhs.index else { return true }
            return left < right
        }
        return characters.enumerated().map { ($0.offset, $0.element.slice) }
    }
}

extension TextReveal {
    init?(_ value: JSONValue?) {
        switch value {
        case let .number(progress): self.init(progress: min(max(progress, 0), 1), unit: .character)
        case let .object(fields):
            guard let progress = fields["progress"]?.number, fields.keys.allSatisfy(["progress", "unit"].contains) else { return nil }
            var unit = Unit.character
            if let name = fields["unit"] {
                guard let named = name.string.flatMap(Unit.init(rawValue:)) else { return nil }
                unit = named
            }
            self.init(progress: min(max(progress, 0), 1), unit: unit)
        default: return nil
        }
    }
}

extension Styles {
    static func markingWords(_ string: AttributedString) -> AttributedString {
        let plain = String(string.characters)
        var starts: Array<Int> = []
        var offset = 0
        var last = plain.startIndex
        plain.enumerateSubstrings(in: plain.startIndex..., options: [.byWords, .substringNotRequired]) { _, range, _, _ in
            offset += plain.distance(from: last, to: range.lowerBound)
            last = range.lowerBound
            starts.append(offset)
        }
        guard !starts.isEmpty else { return string }
        starts[0] = 0
        starts.append(string.characters.count)
        var marked = string
        var lower = marked.startIndex
        for (index, length) in zip(starts, starts.dropFirst()).map({ $1 - $0 }).enumerated() {
            let upper = marked.characters.index(lower, offsetBy: length)
            marked[lower..<upper][RevealWordKey.self] = index
            lower = upper
        }
        return marked
    }
}
