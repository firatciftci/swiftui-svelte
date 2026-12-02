import SwiftUI

nonisolated enum CSSFlex {
    private struct Member {
        let index: Int
        let item: CSSItem
        let base: CGFloat
        let minimum: CGFloat
        let maximum: CGFloat
        var target: CGFloat
        let marginStart: CGFloat?
        let marginEnd: CGFloat?
        let crossMarginStart: CGFloat?
        let crossMarginEnd: CGFloat?
        var isFrozen = false
        var cross: CGFloat = 0
        var isStretched = false
        var mainStart: CGFloat = 0
        var crossStart: CGFloat = 0

        var outerMain: CGFloat { target + (marginStart ?? 0) + (marginEnd ?? 0) }
    }

    private struct Line {
        var members: Array<Member> = []
        var cross: CGFloat = 0
        var crossStart: CGFloat = 0
    }

    private struct Proposal {
        let index: Int
        let target: CGFloat
        let clamped: CGFloat
    }

    static func layout<Children: CSSChildren>(
        _ container: CSSContainer, _ children: Children, proposal: ProposedViewSize
    ) -> CSSLayoutResult {
        let axis = CSSAxis(horizontal: !container.vertical)
        let innerMain = axis.horizontal ? proposal.width : proposal.height
        let innerCross = axis.horizontal ? proposal.height : proposal.width
        let mainGap = axis.horizontal ? container.columnGap : container.rowGap
        let crossGap = axis.horizontal ? container.rowGap : container.columnGap
        let order = (0..<children.count).sorted { (children.item($0).order, $0) < (children.item($1).order, $1) }
        let members = order.map { member(at: $0, children, axis, innerMain: innerMain, innerCross: innerCross) }

        var lines = breakLines(members, innerMain: innerMain, gap: mainGap, wraps: container.wrap != .off)
        for index in lines.indices {
            resolveMain(&lines[index], innerMain: innerMain, gap: mainGap)
            sizeCross(&lines[index], children, axis, innerCross: innerCross, container: container)
        }
        let contentMain =
            lines.map { line in
                line.members.map(\.outerMain).total + mainGap * CGFloat(max(line.members.count - 1, 0))
            }.max() ?? 0
        let crossCount = lines.count
        distributeLines(&lines, innerCross: innerCross, crossGap: crossGap, container: container)
        let lineTotal = lines.map(\.cross).total + crossGap * CGFloat(max(crossCount - 1, 0))
        let mainLength = innerMain ?? contentMain
        let crossLength = innerCross ?? lineTotal
        var frames = Array(repeating: CGRect.zero, count: children.count)
        for line in lines {
            for member in placeMain(line, mainGap: mainGap, length: mainLength, container: container) {
                let placed = placeCross(member, in: line, container: container, crossLength: crossLength)
                let origin = axis.point(main: placed.mainStart, cross: placed.crossStart)
                let size = axis.size(main: placed.target, cross: placed.cross)
                frames[placed.index] = CGRect(origin: origin, size: size)
            }
        }
        return CSSLayoutResult(content: axis.size(main: contentMain, cross: lineTotal), frames: frames)
    }

    private static func member<Children: CSSChildren>(
        at index: Int, _ children: Children, _ axis: CSSAxis, innerMain: CGFloat?, innerCross: CGFloat?
    ) -> Member {
        let item = children.item(index)
        let inline = axis.horizontal ? innerMain : innerCross
        let ideal = children.measure(index, .unspecified)
        let idealMain = axis.main(ideal)
        let specified = axis.mainLength(item).resolved(against: innerMain)
        let contentMain = axis.main(children.measure(index, axis.proposal(main: 0, cross: nil)))
        let base: CGFloat =
            switch item.basis {
            case let .points(length): length
            case let .percent(fraction): innerMain.map { $0 * fraction } ?? idealMain
            case .auto, .unbounded: specified ?? idealMain
            }
        let minimum: CGFloat =
            switch axis.minMain(item) {
            case .auto: min(specified ?? .infinity, contentMain)
            case let .points(length): length
            case let .percent(fraction): innerMain.map { $0 * fraction } ?? 0
            case .unbounded: 0
            }
        let maximum: CGFloat =
            switch axis.maxMain(item) {
            case .auto, .unbounded: .infinity
            case let .points(length): length
            case let .percent(fraction): innerMain.map { $0 * fraction } ?? .infinity
            }
        let marginStart = axis.marginStart(item.margin)
        let marginEnd = axis.marginEnd(item.margin)
        let crossStart = axis.crossMarginStart(item.margin)
        let crossEnd = axis.crossMarginEnd(item.margin)
        return Member(
            index: index,
            item: item,
            base: base,
            minimum: minimum,
            maximum: maximum,
            target: clamp(base, minimum, maximum),
            marginStart: margin(marginStart, inline: inline),
            marginEnd: margin(marginEnd, inline: inline),
            crossMarginStart: margin(crossStart, inline: inline),
            crossMarginEnd: margin(crossEnd, inline: inline)
        )
    }

    private static func margin(_ length: CSSLength, inline: CGFloat?) -> CGFloat? {
        if length == .auto { return nil }
        return length.resolved(against: inline) ?? 0
    }

    private static func breakLines(_ members: Array<Member>, innerMain: CGFloat?, gap: CGFloat, wraps: Bool) -> Array<Line> {
        guard wraps, let innerMain else { return [Line(members: members)] }
        var lines: Array<Line> = []
        var current = Line()
        var used: CGFloat = 0
        for member in members {
            if !current.members.isEmpty, used + gap + member.outerMain > innerMain {
                lines.append(current)
                current = Line()
                used = 0
            }
            used += (current.members.isEmpty ? 0 : gap) + member.outerMain
            current.members.append(member)
        }
        if !current.members.isEmpty { lines.append(current) }
        return lines
    }

    private static func resolveMain(_ line: inout Line, innerMain: CGFloat?, gap: CGFloat) {
        guard let innerMain else { return }
        let gaps = gap * CGFloat(max(line.members.count - 1, 0))
        let hypothetical = line.members.map(\.outerMain).total + gaps
        let growing = hypothetical < innerMain
        for index in line.members.indices {
            let member = line.members[index]
            let factor = growing ? member.item.grow : member.item.shrink
            let inflexible = factor == 0 || (growing ? member.base > member.target : member.base < member.target)
            if inflexible { line.members[index].isFrozen = true }
        }
        while line.members.contains(where: { !$0.isFrozen }) {
            var frozenOuter: CGFloat = 0
            var sumGrow: CGFloat = 0
            var sumScaled: CGFloat = 0
            for member in line.members {
                if member.isFrozen {
                    frozenOuter += member.outerMain
                } else {
                    frozenOuter += member.base + (member.marginStart ?? 0) + (member.marginEnd ?? 0)
                    sumGrow += member.item.grow
                    sumScaled += member.item.shrink * member.base
                }
            }
            var remaining = innerMain - gaps - frozenOuter
            if growing, sumGrow < 1 { remaining *= sumGrow }
            var proposals: Array<Proposal> = []
            for (index, member) in line.members.enumerated() where !member.isFrozen {
                let target: CGFloat =
                    if growing {
                        sumGrow > 0 ? member.base + remaining * member.item.grow / sumGrow : member.base
                    } else {
                        sumScaled > 0 ? member.base + remaining * member.item.shrink * member.base / sumScaled : member.base
                    }
                proposals.append(Proposal(index: index, target: target, clamped: clamp(target, member.minimum, member.maximum)))
            }
            let violation = proposals.map { $0.clamped - $0.target }.total
            for proposal in proposals {
                let difference = proposal.clamped - proposal.target
                let isFrozen = violation == 0 || (violation > 0 && difference > 0) || (violation < 0 && difference < 0)
                if isFrozen {
                    line.members[proposal.index].target = proposal.clamped
                    line.members[proposal.index].isFrozen = true
                }
            }
        }
    }

    private static func sizeCross<Children: CSSChildren>(
        _ line: inout Line, _ children: Children, _ axis: CSSAxis, innerCross: CGFloat?, container: CSSContainer
    ) {
        for index in line.members.indices {
            let member = line.members[index]
            let item = member.item
            let minimum = axis.minCross(item).resolved(against: innerCross) ?? 0
            let maximum = axis.maxCross(item).resolved(against: innerCross) ?? .infinity
            let explicit = axis.crossLength(item).resolved(against: innerCross)
            let hasAutoMargin = member.crossMarginStart == nil || member.crossMarginEnd == nil
            let align = item.alignSelf ?? container.alignItems
            let measured = explicit ?? axis.cross(children.measure(member.index, axis.proposal(main: member.target, cross: nil)))
            line.members[index].cross = clamp(measured, minimum, maximum)
            line.members[index].isStretched = explicit == nil && align == .stretch && !hasAutoMargin
        }
        let outer = line.members.map { $0.cross + ($0.crossMarginStart ?? 0) + ($0.crossMarginEnd ?? 0) }
        line.cross = outer.max() ?? 0
        if let innerCross, container.wrap == .off { line.cross = innerCross }
    }

    private static func distributeLines(
        _ lines: inout Array<Line>, innerCross: CGFloat?, crossGap: CGFloat, container: CSSContainer
    ) {
        if container.wrap == .off {
            if let innerCross, !lines.isEmpty { lines[0].cross = innerCross }
            return
        }
        let gaps = crossGap * CGFloat(max(lines.count - 1, 0))
        if let innerCross, container.alignContent == .stretch {
            let free = innerCross - lines.map(\.cross).total - gaps
            if free > 0 {
                for index in lines.indices { lines[index].cross += free / CGFloat(lines.count) }
            }
        }
        let remaining = innerCross.map { $0 - lines.map(\.cross).total - gaps } ?? 0
        let distribution =
            innerCross == nil
            ? (leading: CGFloat(0), spacing: CGFloat(0)) : distribute(remaining, count: lines.count, container.alignContent)
        var position = distribution.leading
        for index in lines.indices {
            lines[index].crossStart = position
            position += lines[index].cross + crossGap + distribution.spacing
        }
    }

    private static func placeMain(
        _ line: Line, mainGap: CGFloat, length: CGFloat, container: CSSContainer
    ) -> Array<Member> {
        var members = line.members
        let used = members.map(\.outerMain).total + mainGap * CGFloat(max(members.count - 1, 0))
        var free = length - used
        let autoSides = members.filter { $0.marginStart == nil }.count + members.filter { $0.marginEnd == nil }.count
        var autoShare: CGFloat = 0
        if autoSides > 0 {
            autoShare = max(free, 0) / CGFloat(autoSides)
            free = 0
        }
        let mode = container.justify == .stretch ? CSSDistribution.start : container.justify
        let distribution = distribute(free, count: members.count, mode)
        var cursor = distribution.leading
        for index in members.indices {
            let member = members[index]
            cursor += member.marginStart ?? autoShare
            members[index].mainStart = cursor
            cursor += member.target + (member.marginEnd ?? autoShare) + mainGap + distribution.spacing
        }
        if container.reverse {
            for index in members.indices {
                members[index].mainStart = length - members[index].mainStart - members[index].target
            }
        }
        return members
    }

    private static func placeCross(
        _ member: Member, in line: Line, container: CSSContainer, crossLength: CGFloat
    ) -> Member {
        var placed = member
        let startMargin = member.crossMarginStart
        let endMargin = member.crossMarginEnd
        if member.isStretched { placed.cross = max(line.cross - (startMargin ?? 0) - (endMargin ?? 0), 0) }
        let outer = placed.cross + (startMargin ?? 0) + (endMargin ?? 0)
        let free = max(line.cross - outer, 0)
        let autoSides = (startMargin == nil ? 1 : 0) + (endMargin == nil ? 1 : 0)
        var offset: CGFloat
        if autoSides > 0 {
            offset = startMargin ?? free / CGFloat(autoSides)
        } else {
            switch member.item.alignSelf ?? container.alignItems {
            case .start, .stretch: offset = startMargin ?? 0
            case .end: offset = line.cross - placed.cross - (endMargin ?? 0)
            case .center: offset = (line.cross - placed.cross + (startMargin ?? 0) - (endMargin ?? 0)) / 2
            }
        }
        let logical = line.crossStart + offset
        placed.crossStart = container.wrap == .reverse ? crossLength - (logical + placed.cross) : logical
        return placed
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
