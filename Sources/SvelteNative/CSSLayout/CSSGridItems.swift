import SwiftUI

nonisolated extension CSSGrid {
    struct Contribution {
        let start: Int
        let count: Int
        let minimum: CGFloat
        let maximum: CGFloat
    }

    struct Sizing {
        let length: CSSLength
        let start: CSSLength
        let end: CSSLength
    }

    static func columnContributions<Children: CSSChildren>(
        _ placements: Array<Placement>, _ children: Children, inner: CGFloat?
    ) -> Array<Contribution> {
        placements.map { placement in
            let item = children.item(placement.index)
            let outer = margins(item.margin.leading, item.margin.trailing, inner: inner)
            if let fixed = item.width.resolved(against: inner) {
                return Contribution(
                    start: placement.columns.lowerBound, count: placement.columns.count, minimum: fixed + outer, maximum: fixed + outer)
            }
            let minimum = children.measure(placement.index, ProposedViewSize(width: 0, height: nil)).width
            let maximum = children.measure(placement.index, .unspecified).width
            return Contribution(
                start: placement.columns.lowerBound, count: placement.columns.count, minimum: minimum + outer, maximum: maximum + outer)
        }
    }

    static func rowContributions<Children: CSSChildren>(
        _ placements: Array<Placement>, _ children: Children, columns: Array<CGFloat>, columnGap: CGFloat, inner: CGFloat?
    ) -> Array<Contribution> {
        placements.map { placement in
            let item = children.item(placement.index)
            let outer = margins(item.margin.top, item.margin.bottom, inner: inner)
            if let fixed = item.height.resolved(against: inner) {
                return Contribution(
                    start: placement.rows.lowerBound, count: placement.rows.count, minimum: fixed + outer, maximum: fixed + outer)
            }
            let width = extent(columns, placement.columns, gap: columnGap)
            let height = children.measure(placement.index, ProposedViewSize(width: width, height: nil)).height + outer
            return Contribution(start: placement.rows.lowerBound, count: placement.rows.count, minimum: height, maximum: height)
        }
    }

    static func margins(_ start: CSSLength, _ end: CSSLength, inner: CGFloat?) -> CGFloat {
        (start.resolved(against: inner) ?? 0) + (end.resolved(against: inner) ?? 0)
    }

    static func placeItem<Children: CSSChildren>(
        _ index: Int, _ children: Children, _ container: CSSContainer, area: CGRect
    ) -> CGRect {
        let item = children.item(index)
        let ideal = children.measure(index, .unspecified)
        let inline = placeAxis(
            Sizing(length: item.width, start: item.margin.leading, end: item.margin.trailing),
            alignment: item.justifySelf ?? container.justifyItems, area: area.width, natural: ideal.width, inner: area.width)
        let block = placeAxis(
            Sizing(length: item.height, start: item.margin.top, end: item.margin.bottom),
            alignment: item.alignSelf ?? container.alignItems, area: area.height, natural: ideal.height, inner: area.width)
        return CGRect(x: area.minX + inline.position, y: area.minY + block.position, width: inline.size, height: block.size)
    }

    static func placeAxis(
        _ sizing: Sizing, alignment: CSSAlignment, area: CGFloat, natural: CGFloat, inner: CGFloat
    ) -> (position: CGFloat, size: CGFloat) {
        let startMargin = sizing.start.resolved(against: inner) ?? 0
        let endMargin = sizing.end.resolved(against: inner) ?? 0
        let available = max(area - startMargin - endMargin, 0)
        let fixed = sizing.length.resolved(against: area)
        let autoSides = (sizing.start == .auto ? 1 : 0) + (sizing.end == .auto ? 1 : 0)
        if fixed == nil, alignment == .stretch, autoSides == 0 {
            return (startMargin, available)
        }
        let size = fixed ?? min(natural, available)
        if autoSides > 0 {
            let share = max(available - size, 0) / CGFloat(autoSides)
            return (startMargin + (sizing.start == .auto ? share : 0), size)
        }
        return (startMargin + offset(alignment, free: available - size), size)
    }

    static func offset(_ alignment: CSSAlignment, free: CGFloat) -> CGFloat {
        switch alignment {
        case .start, .stretch: 0
        case .end: free
        case .center: free / 2
        }
    }
}
