import SwiftUI

nonisolated enum CSSGrid {
    struct Span {
        var start: Int?
        var count: Int
    }

    struct Placement {
        let index: Int
        var column: Span
        var row: Span

        var columns: Range<Int> { (column.start ?? 0)..<((column.start ?? 0) + column.count) }
        var rows: Range<Int> { (row.start ?? 0)..<((row.start ?? 0) + row.count) }
    }

    private struct Cell: Hashable {
        var row: Int
        var column: Int
    }

    private struct Track {
        var base: CGFloat = 0
        var limit: CGFloat = .infinity
        var isContent = false
        var isFlex = false
        var flexFactor: CGFloat = 0
        var maxContent: CGFloat = 0
    }

    private struct Sizes {
        var sizes: Array<CGFloat>
        var leading: CGFloat
        var spacing: CGFloat
    }

    private struct Dimension {
        let tracks: Array<GridTrack>
        let inner: CGFloat?
        let gap: CGFloat
        let distribution: CSSDistribution
    }

    static func layout<Children: CSSChildren>(
        _ container: CSSContainer, _ children: Children, proposal: ProposedViewSize
    ) -> CSSLayoutResult {
        let order = (0..<children.count).sorted { (children.item($0).order, $0) < (children.item($1).order, $1) }
        let columnTemplate = container.columns.expand(inner: proposal.width, gap: container.columnGap)
        let rowTemplate = container.rows.expand(inner: proposal.height, gap: container.rowGap)
        let placements = place(order, children, container, columns: columnTemplate.tracks.count, rows: rowTemplate.tracks.count)
        let columnCount = max(columnTemplate.tracks.count, placements.map(\.columns.upperBound).max() ?? 0)
        let rowCount = max(rowTemplate.tracks.count, placements.map(\.rows.upperBound).max() ?? 0)
        let columnTracks = (0..<columnCount).map { index in
            index < columnTemplate.tracks.count ? columnTemplate.tracks[index] : container.autoColumns
        }
        let rowTracks = (0..<rowCount).map { index in
            index < rowTemplate.tracks.count ? rowTemplate.tracks[index] : container.autoRows
        }
        let columns = size(
            Dimension(tracks: columnTracks, inner: proposal.width, gap: container.columnGap, distribution: container.justify),
            contributions: columnContributions(placements, children, inner: proposal.width),
            collapsing: collapsing(columnTemplate.collapsible, placements, \.columns))
        let rows = size(
            Dimension(tracks: rowTracks, inner: proposal.height, gap: container.rowGap, distribution: container.alignContent),
            contributions: rowContributions(
                placements, children, columns: columns.sizes, columnGap: container.columnGap, inner: proposal.height),
            collapsing: collapsing(rowTemplate.collapsible, placements, \.rows))
        let columnOrigins = origins(columns, gap: container.columnGap)
        let rowOrigins = origins(rows, gap: container.rowGap)
        var frames = Array(repeating: CGRect.zero, count: children.count)
        for placement in placements {
            let area = CGRect(
                x: columnOrigins[placement.columns.lowerBound],
                y: rowOrigins[placement.rows.lowerBound],
                width: extent(columns.sizes, placement.columns, gap: container.columnGap),
                height: extent(rows.sizes, placement.rows, gap: container.rowGap))
            frames[placement.index] = placeItem(placement.index, children, container, area: area)
        }
        let width = columns.sizes.total + container.columnGap * CGFloat(max(columnCount - 1, 0))
        let height = rows.sizes.total + container.rowGap * CGFloat(max(rowCount - 1, 0))
        return CSSLayoutResult(content: CGSize(width: width, height: height), frames: frames)
    }

    static func extent(_ sizes: Array<CGFloat>, _ range: Range<Int>, gap: CGFloat) -> CGFloat {
        let tracks = sizes[range.clamped(to: 0..<sizes.count)]
        return tracks.total + gap * CGFloat(max(tracks.count - 1, 0))
    }

    private static func origins(_ sizes: Sizes, gap: CGFloat) -> Array<CGFloat> {
        var position = sizes.leading
        var result: Array<CGFloat> = []
        for size in sizes.sizes {
            result.append(position)
            position += size + gap + sizes.spacing
        }
        return result
    }

    private static func occupancy(_ placements: Array<Placement>, _ axis: KeyPath<Placement, Range<Int>>) -> Array<Bool> {
        var occupied: Array<Bool> = []
        for placement in placements {
            let range = placement[keyPath: axis]
            if let last = range.last, occupied.count <= last {
                occupied.append(contentsOf: Array(repeating: false, count: last + 1 - occupied.count))
            }
            for index in range { occupied[index] = true }
        }
        return occupied
    }

    private static func place<Children: CSSChildren>(
        _ order: Array<Int>, _ children: Children, _ container: CSSContainer, columns: Int, rows: Int
    ) -> Array<Placement> {
        var placements = order.map { index in
            let item = children.item(index)
            return Placement(
                index: index, column: lineSpan(item.columnStart, item.columnEnd), row: lineSpan(item.rowStart, item.rowEnd))
        }
        var taken = Set<Cell>()
        for index in placements.indices where placements[index].column.start != nil && placements[index].row.start != nil {
            occupy(placements[index], &taken)
        }
        for index in placements.indices where placements[index].row.start != nil && placements[index].column.start == nil {
            let span = placements[index].rows
            var column = 0
            while !isFree(column..<(column + placements[index].column.count), span, taken) { column += 1 }
            placements[index].column.start = column
            occupy(placements[index], &taken)
        }
        var cursor = Cell(row: 0, column: 0)
        for index in placements.indices where placements[index].row.start == nil {
            if container.isDense { cursor = Cell(row: 0, column: 0) }
            if let column = placements[index].column.start {
                if column < cursor.column { cursor.row += 1 }
                cursor.column = column
                while !isFree(placements[index].columns, cursor.row..<(cursor.row + placements[index].row.count), taken) { cursor.row += 1 }
                placements[index].row.start = cursor.row
            } else {
                let cell =
                    container.flow == .row
                    ? nextRowCell(&cursor, placements[index], columns: columns, taken: taken)
                    : nextColumnCell(&cursor, placements[index], rows: rows, taken: taken)
                placements[index].column.start = cell.column
                placements[index].row.start = cell.row
            }
            occupy(placements[index], &taken)
        }
        return placements
    }

    private static func lineSpan(_ start: CSSGridLine, _ end: CSSGridLine) -> Span {
        switch (start, end) {
        case let (.line(first), .line(last)): Span(start: first - 1, count: max(last - first, 1))
        case let (.line(first), .span(count)): Span(start: first - 1, count: count)
        case let (.line(first), .auto): Span(start: first - 1, count: 1)
        case let (.span(count), _): Span(start: nil, count: count)
        case let (.auto, .span(count)): Span(start: nil, count: count)
        case let (.auto, .line(last)): Span(start: max(last - 2, 0), count: 1)
        case (.auto, .auto): Span(start: nil, count: 1)
        }
    }

    private static func nextRowCell(_ cursor: inout Cell, _ placement: Placement, columns: Int, taken: Set<Cell>) -> Cell {
        let width = placement.column.count
        var row = cursor.row
        var column = cursor.column
        while true {
            while column + width <= max(columns, width) {
                if isFree(column..<(column + width), row..<(row + placement.row.count), taken) {
                    cursor = Cell(row: row, column: column + width)
                    return Cell(row: row, column: column)
                }
                column += 1
            }
            row += 1
            column = 0
        }
    }

    private static func nextColumnCell(_ cursor: inout Cell, _ placement: Placement, rows: Int, taken: Set<Cell>) -> Cell {
        let height = placement.row.count
        var column = cursor.column
        var row = cursor.row
        while true {
            while row + height <= max(rows, height) {
                if isFree(column..<(column + placement.column.count), row..<(row + height), taken) {
                    cursor = Cell(row: row + height, column: column)
                    return Cell(row: row, column: column)
                }
                row += 1
            }
            column += 1
            row = 0
        }
    }

    private static func isFree(_ columns: Range<Int>, _ rows: Range<Int>, _ taken: Set<Cell>) -> Bool {
        for row in rows {
            for column in columns where taken.contains(Cell(row: row, column: column)) { return false }
        }
        return true
    }

    private static func occupy(_ placement: Placement, _ taken: inout Set<Cell>) {
        for row in placement.rows {
            for column in placement.columns { taken.insert(Cell(row: row, column: column)) }
        }
    }

    private static func collapsing(
        _ collapsible: Set<Int>, _ placements: Array<Placement>, _ axis: KeyPath<Placement, Range<Int>>
    ) -> Set<Int> {
        let occupied = occupancy(placements, axis)
        return collapsible.filter { !($0 < occupied.count && occupied[$0]) }
    }

    private static func size(
        _ dimension: Dimension, contributions: Array<Contribution>, collapsing: Set<Int>
    ) -> Sizes {
        let inner = dimension.inner
        let gap = dimension.gap
        let distribution = dimension.distribution
        var state = dimension.tracks.map { initial($0, inner: inner) }
        for index in collapsing where index < state.count {
            state[index].base = 0
            state[index].limit = 0
        }
        for contribution in contributions where contribution.count == 1 {
            guard contribution.start < state.count else { continue }
            let index = contribution.start
            if state[index].isContent {
                state[index].base = max(state[index].base, contribution.minimum)
                state[index].maxContent = max(state[index].maxContent, contribution.maximum)
                if !state[index].isFlex {
                    state[index].limit =
                        state[index].limit.isInfinite
                        ? max(state[index].base, contribution.maximum) : max(state[index].limit, contribution.maximum)
                }
            }
        }
        for contribution in contributions.sorted(by: { $0.count < $1.count }) where contribution.count > 1 {
            spread(contribution, into: &state, gap: gap)
        }
        for index in state.indices where !state[index].isFlex && state[index].limit.isInfinite {
            state[index].limit = state[index].base
        }
        let hasFlex = state.contains(where: \.isFlex)
        let fixed = state.map(\.base).total + gap * CGFloat(max(state.count - 1, 0))
        if let inner, inner > fixed {
            maximize(&state, free: inner - fixed)
        }
        if let inner, !hasFlex, distribution == .stretch {
            let free = inner - state.map(\.base).total - gap * CGFloat(max(state.count - 1, 0))
            let growable = state.indices.filter { state[$0].isContent && !state[$0].isFlex }
            if free > 0, !growable.isEmpty {
                for index in growable { state[index].base += free / CGFloat(growable.count) }
            }
        }
        resolveFlex(&state, inner: inner, gap: gap)
        let used = state.map(\.base).total + gap * CGFloat(max(state.count - 1, 0))
        var leading: CGFloat = 0
        var spacing: CGFloat = 0
        if let inner, !hasFlex {
            (leading, spacing) = distribute(inner - used, count: state.count, distribution == .stretch ? .start : distribution)
        }
        return Sizes(sizes: state.map(\.base), leading: leading, spacing: spacing)
    }

    private static func initial(_ track: GridTrack, inner: CGFloat?) -> Track {
        switch track {
        case let .points(length): Track(base: length, limit: length)
        case let .percent(fraction):
            if let inner { Track(base: inner * fraction, limit: inner * fraction) } else { Track(isContent: true) }
        case .auto, .minContent, .maxContent: Track(base: 0, limit: .infinity, isContent: true)
        case let .flex(factor): Track(base: 0, limit: .infinity, isContent: true, isFlex: true, flexFactor: factor)
        case let .minmax(minimum, maximum): minmaxTrack(minimum, maximum, inner: inner)
        }
    }

    private static func minmaxTrack(_ minimum: GridTrack, _ maximum: GridTrack, inner: CGFloat?) -> Track {
        var track = Track()
        switch minimum {
        case let .points(length): track.base = length
        case let .percent(fraction): track.base = inner.map { $0 * fraction } ?? 0
        case .auto, .minContent, .maxContent, .flex: track.isContent = true
        case .minmax: break
        }
        switch maximum {
        case let .points(length): track.limit = length
        case let .percent(fraction): track.limit = inner.map { $0 * fraction } ?? .infinity
        case let .flex(factor):
            track.isFlex = true
            track.flexFactor = factor
        case .auto, .maxContent, .minContent: track.isContent = true
        case .minmax: break
        }
        return track
    }

    private static func spread(_ contribution: Contribution, into state: inout Array<Track>, gap: CGFloat) {
        let range = contribution.start..<min(contribution.start + contribution.count, state.count)
        guard !range.isEmpty else { return }
        let internalGaps = gap * CGFloat(range.count - 1)
        let baseSum = range.map { state[$0].base }.total
        let contentTracks = range.filter { state[$0].isContent && !state[$0].isFlex }
        let minimumTargets = contentTracks.isEmpty ? Array(range) : contentTracks
        let extra = contribution.minimum - internalGaps - baseSum
        if extra > 0 {
            for index in minimumTargets { state[index].base += extra / CGFloat(minimumTargets.count) }
        }
        let limitSum = range.map { state[$0].limit.isInfinite ? state[$0].base : state[$0].limit }.total
        let maximumExtra = contribution.maximum - internalGaps - limitSum
        if maximumExtra > 0, !contentTracks.isEmpty {
            for index in contentTracks {
                let limit = state[index].limit.isInfinite ? state[index].base : state[index].limit
                state[index].limit = limit + maximumExtra / CGFloat(contentTracks.count)
            }
        }
    }

    private static func maximize(_ state: inout Array<Track>, free: CGFloat) {
        var remaining = free
        var growable = state.indices.filter { !state[$0].isFlex && state[$0].base < state[$0].limit }
        while remaining > 0.001, !growable.isEmpty {
            let share = remaining / CGFloat(growable.count)
            var spent: CGFloat = 0
            for index in growable {
                let grow = min(share, state[index].limit - state[index].base)
                state[index].base += grow
                spent += grow
            }
            remaining -= spent
            growable = growable.filter { state[$0].base < state[$0].limit }
            if spent <= 0 { break }
        }
    }

    private static func resolveFlex(_ state: inout Array<Track>, inner: CGFloat?, gap: CGFloat) {
        let flexIndices = state.indices.filter { state[$0].isFlex }
        guard !flexIndices.isEmpty else { return }
        guard let inner else {
            let fraction = flexIndices.map { state[$0].maxContent / max(state[$0].flexFactor, .leastNonzeroMagnitude) }.max() ?? 0
            for index in flexIndices { state[index].base = max(state[index].base, fraction * state[index].flexFactor) }
            return
        }
        var leftover = inner - gap * CGFloat(max(state.count - 1, 0))
        for index in state.indices where !state[index].isFlex { leftover -= state[index].base }
        var unresolved = Set(flexIndices)
        var hypothetical: CGFloat = 0
        while !unresolved.isEmpty {
            let factors = unresolved.map { state[$0].flexFactor }.total
            hypothetical = leftover / max(factors, 1)
            let inflexible = unresolved.filter { state[$0].base > state[$0].flexFactor * hypothetical }
            if inflexible.isEmpty { break }
            for index in inflexible {
                leftover -= state[index].base
                unresolved.remove(index)
            }
        }
        for index in flexIndices {
            state[index].base = max(state[index].base, state[index].flexFactor * hypothetical)
        }
    }

    private static func distribute(
        _ free: CGFloat, count: Int, _ mode: CSSDistribution
    ) -> (leading: CGFloat, spacing: CGFloat) {
        switch mode {
        case .end: (free, 0)
        case .center: (free / 2, 0)
        case .between where count > 1 && free > 0: (0, free / CGFloat(count - 1))
        case .around where count > 0 && free > 0: (free / CGFloat(count) / 2, free / CGFloat(count))
        case .evenly where count > 0 && free > 0: (free / CGFloat(count + 1), free / CGFloat(count + 1))
        default: (0, 0)
        }
    }
}
