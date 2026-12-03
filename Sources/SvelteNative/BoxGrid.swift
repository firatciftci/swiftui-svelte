import SwiftUI

nonisolated enum BoxGrid {
    struct Track: Equatable {
        var minUnit: Double = 0
        var min: Double = 0
        var maxUnit: Double = 0
        var max: Double = 0
    }

    enum Item: Equatable {
        case track(Track)
        case repeated(count: Int, Array<Track>)
        case filling(Array<Track>)
    }

    static func isGrid(_ style: Array<Double>) -> Bool {
        BoxScroll.segments(of: style).contains { $0.count == 2 && $0.first == 1 && $0.last == 2 }
    }

    static func tail(of style: Array<Double>) -> [Double: ArraySlice<Double>] {
        guard let last = BoxScroll.segments(of: style).last, let first = last.first, first >= 43 else { return [:] }
        var found: [Double: ArraySlice<Double>] = [:]
        var index = last.startIndex
        while index < style.count {
            let tag = style[index]
            let end: Int
            switch tag {
            case 43, 44:
                end = templateEnd(style, from: index + 1)
            case 45, 46:
                end = index + 2 + 4 * Int(style[safe: index + 1] ?? 0)
            case 47:
                end = index + 2
            case 48...51:
                end = index + 3
            default:
                return found
            }
            guard end <= style.count, end > index else { return found }
            found[tag] = style[(index + 1)..<end]
            index = end
        }
        return found
    }

    private static func templateEnd(_ style: Array<Double>, from index: Int) -> Int {
        let count = Int(style[safe: index] ?? 0)
        var cursor = index + 1
        for _ in 0..<max(count, 0) {
            if style[safe: cursor] == 1 {
                cursor += 3 + 4 * Int(style[safe: cursor + 2] ?? 0)
            } else {
                cursor += 5
            }
        }
        return cursor
    }

    static func template(_ values: ArraySlice<Double>?) -> Array<Item> {
        guard let values, let count = values.first else { return [] }
        var items: Array<Item> = []
        var cursor = values.startIndex + 1
        for _ in 0..<max(Int(count), 0) {
            guard let kind = values[safe: cursor] else { break }
            if kind == 1 {
                let times = Int(values[safe: cursor + 1] ?? 1)
                let tracks = (0..<Int(values[safe: cursor + 2] ?? 0)).map { track(values, at: cursor + 3 + 4 * $0) }
                items.append(times < 0 ? .filling(tracks) : .repeated(count: times, tracks))
                cursor += 3 + 4 * tracks.count
            } else {
                items.append(.track(track(values, at: cursor + 1)))
                cursor += 5
            }
        }
        return items
    }

    private static func track(_ values: ArraySlice<Double>, at index: Int) -> Track {
        Track(
            minUnit: values[safe: index] ?? 0, min: values[safe: index + 1] ?? 0, maxUnit: values[safe: index + 2] ?? 0,
            max: values[safe: index + 3] ?? 0)
    }

    static func gridItems(_ items: Array<Item>, spacing: CGFloat) -> Array<GridItem> {
        var result: Array<GridItem> = []
        for item in items {
            switch item {
            case let .track(track):
                result.append(GridItem(size(of: track), spacing: spacing))
            case let .repeated(count, tracks):
                for _ in 0..<max(count, 0) {
                    result += tracks.map { GridItem(size(of: $0), spacing: spacing) }
                }
            case let .filling(tracks):
                guard let track = tracks.first else { continue }
                let minimum = track.minUnit == 1 ? track.min : track.maxUnit == 1 ? track.max : 10
                let maximum = track.maxUnit == 1 ? track.max : .infinity
                result.append(GridItem(.adaptive(minimum: minimum, maximum: Swift.max(minimum, maximum)), spacing: spacing))
            }
        }
        return result.isEmpty ? [GridItem(.flexible(), spacing: spacing)] : result
    }

    static func size(of track: Track) -> GridItem.Size {
        switch (track.minUnit, track.maxUnit) {
        case (1, 1) where track.min == track.max:
            .fixed(Swift.max(track.max, 0))
        case (_, 5):
            .flexible(minimum: track.minUnit == 1 ? track.min : 0)
        case (_, 1):
            .flexible(minimum: track.minUnit == 1 ? track.min : 0, maximum: Swift.max(track.max, 0))
        default:
            .flexible(minimum: 0)
        }
    }

    static func spans(_ style: Array<Double>) -> Bool {
        let tail = tail(of: style)
        return (48...51).contains { tail[Double($0)]?.first == 2 && (tail[Double($0)]?.last ?? 1) > 1 }
    }
}

nonisolated extension Collection {
    subscript(safe index: Index) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
