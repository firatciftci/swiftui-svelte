import SwiftUI

nonisolated enum CSSLength: Equatable {
    case auto
    case unbounded
    case points(CGFloat)
    case percent(CGFloat)

    init(_ value: JSONValue?) {
        switch value {
        case let .number(points): self = .points(CGFloat(points))
        case let .string(text): self = Self(text)
        default: self = .auto
        }
    }

    init(_ text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespaces)
        if trimmed == "auto" {
            self = .auto
        } else if trimmed == "none" {
            self = .unbounded
        } else if trimmed == "infinity" {
            self = .percent(1)
        } else if trimmed.hasSuffix("%"), let number = Double(trimmed.dropLast()) {
            self = .percent(CGFloat(number / 100))
        } else if let number = Double(trimmed.hasSuffix("px") ? String(trimmed.dropLast(2)) : trimmed), number.isFinite {
            self = .points(CGFloat(number))
        } else {
            self = .auto
        }
    }

    func resolved(against basis: CGFloat?) -> CGFloat? {
        switch self {
        case let .points(length): length
        case let .percent(fraction): basis.map { $0 * fraction }
        case .auto, .unbounded: nil
        }
    }
}

nonisolated enum CSSAlignment: Equatable {
    case start
    case center
    case end
    case stretch

    init?(_ name: String?) {
        switch name {
        case "start", "leading", "top", "flex-start": self = .start
        case "center": self = .center
        case "end", "trailing", "bottom", "flex-end": self = .end
        case "stretch": self = .stretch
        default: return nil
        }
    }
}

nonisolated enum CSSDistribution: Equatable {
    case stretch
    case start
    case end
    case center
    case between
    case around
    case evenly

    init?(_ name: String?) {
        switch name {
        case "stretch", "normal": self = .stretch
        case "start", "flex-start": self = .start
        case "end", "flex-end": self = .end
        case "center": self = .center
        case "between": self = .between
        case "around": self = .around
        case "evenly": self = .evenly
        default: return nil
        }
    }
}

nonisolated enum CSSGridLine: Equatable {
    case auto
    case line(Int)
    case span(Int)

    init(_ value: JSONValue?) {
        guard let text = value?.string?.trimmingCharacters(in: .whitespaces) else {
            self = .auto
            return
        }
        if text.hasPrefix("span"), let count = Int(text.dropFirst(4).trimmingCharacters(in: .whitespaces)), count > 0 {
            self = .span(count)
        } else if let number = Int(text), number > 0 {
            self = .line(number)
        } else {
            self = .auto
        }
    }
}

nonisolated struct CSSMargin: Equatable {
    var top = CSSLength.points(0)
    var leading = CSSLength.points(0)
    var bottom = CSSLength.points(0)
    var trailing = CSSLength.points(0)

    init() {}

    init(_ value: JSONValue?) {
        guard let edges = Edges(value) else { return }
        top = Self.length(edges.top)
        leading = Self.length(edges.leading)
        bottom = Self.length(edges.bottom)
        trailing = Self.length(edges.trailing)
    }

    private static func length(_ value: JSONValue?) -> CSSLength {
        value == nil ? .points(0) : CSSLength(value)
    }
}

nonisolated struct CSSItem: Equatable {
    var order = 0
    var grow: CGFloat = 0
    var shrink: CGFloat = 1
    var basis = CSSLength.auto
    var width = CSSLength.auto
    var height = CSSLength.auto
    var minWidth = CSSLength.auto
    var minHeight = CSSLength.auto
    var maxWidth = CSSLength.unbounded
    var maxHeight = CSSLength.unbounded
    var margin = CSSMargin()
    var alignSelf: CSSAlignment?
    var justifySelf: CSSAlignment?
    var columnStart = CSSGridLine.auto
    var columnEnd = CSSGridLine.auto
    var rowStart = CSSGridLine.auto
    var rowEnd = CSSGridLine.auto

    init() {}

    init(_ attributes: [String: JSONValue]) {
        order = attributes["order"]?.integer ?? 0
        grow = Self.factor(attributes["grow"], default: 0)
        shrink = Self.factor(attributes["shrink"], default: 1)
        basis = attributes["basis"].map { CSSLength($0) } ?? .auto
        width = Self.size(attributes["width"], minimum: .auto)
        height = Self.size(attributes["height"], minimum: .auto)
        minWidth = Self.size(attributes["minwidth"], minimum: .auto)
        minHeight = Self.size(attributes["minheight"], minimum: .auto)
        maxWidth = Self.size(attributes["maxwidth"], minimum: .unbounded)
        maxHeight = Self.size(attributes["maxheight"], minimum: .unbounded)
        margin = CSSMargin(attributes["margin"])
        alignSelf = CSSAlignment(attributes["selfalign"]?.string)
        justifySelf = CSSAlignment(attributes["justifyself"]?.string)
        columnStart = CSSGridLine(attributes["gridcolumnstart"])
        columnEnd = CSSGridLine(attributes["gridcolumnend"])
        rowStart = CSSGridLine(attributes["gridrowstart"])
        rowEnd = CSSGridLine(attributes["gridrowend"])
    }

    private static func factor(_ value: JSONValue?, default fallback: CGFloat) -> CGFloat {
        switch value {
        case let .number(number): max(CGFloat(number), 0)
        case let .bool(flag): flag ? 1 : 0
        case nil, .null: fallback
        default: fallback
        }
    }

    private static func size(_ value: JSONValue?, minimum: CSSLength) -> CSSLength {
        guard let value else { return minimum }
        let length = CSSLength(value)
        return length == .auto ? minimum : length
    }
}

nonisolated struct CSSItemKey: LayoutValueKey {
    static let defaultValue = CSSItem()
}

nonisolated protocol CSSChildren {
    var count: Int { get }
    func measure(_ index: Int, _ proposal: ProposedViewSize) -> CGSize
    func item(_ index: Int) -> CSSItem
}

extension Layout.Subviews: CSSChildren {
    nonisolated func measure(_ index: Int, _ proposal: ProposedViewSize) -> CGSize {
        self[index].sizeThatFits(proposal)
    }

    nonisolated func item(_ index: Int) -> CSSItem {
        self[index][CSSItemKey.self]
    }
}

nonisolated struct CSSLayoutResult: Equatable {
    var content: CGSize
    var frames: Array<CGRect>
}

nonisolated struct CSSAxis {
    let horizontal: Bool

    func main(_ size: CGSize) -> CGFloat {
        horizontal ? size.width : size.height
    }

    func cross(_ size: CGSize) -> CGFloat {
        horizontal ? size.height : size.width
    }

    func size(main: CGFloat, cross: CGFloat) -> CGSize {
        horizontal ? CGSize(width: main, height: cross) : CGSize(width: cross, height: main)
    }

    func point(main: CGFloat, cross: CGFloat) -> CGPoint {
        horizontal ? CGPoint(x: main, y: cross) : CGPoint(x: cross, y: main)
    }

    func proposal(main: CGFloat?, cross: CGFloat?) -> ProposedViewSize {
        horizontal ? ProposedViewSize(width: main, height: cross) : ProposedViewSize(width: cross, height: main)
    }

    func marginStart(_ margin: CSSMargin) -> CSSLength {
        horizontal ? margin.leading : margin.top
    }

    func marginEnd(_ margin: CSSMargin) -> CSSLength {
        horizontal ? margin.trailing : margin.bottom
    }

    func crossMarginStart(_ margin: CSSMargin) -> CSSLength {
        horizontal ? margin.top : margin.leading
    }

    func crossMarginEnd(_ margin: CSSMargin) -> CSSLength {
        horizontal ? margin.bottom : margin.trailing
    }

    func mainLength(_ item: CSSItem) -> CSSLength {
        horizontal ? item.width : item.height
    }

    func crossLength(_ item: CSSItem) -> CSSLength {
        horizontal ? item.height : item.width
    }

    func minMain(_ item: CSSItem) -> CSSLength {
        horizontal ? item.minWidth : item.minHeight
    }

    func maxMain(_ item: CSSItem) -> CSSLength {
        horizontal ? item.maxWidth : item.maxHeight
    }

    func minCross(_ item: CSSItem) -> CSSLength {
        horizontal ? item.minHeight : item.minWidth
    }

    func maxCross(_ item: CSSItem) -> CSSLength {
        horizontal ? item.maxHeight : item.maxWidth
    }
}

nonisolated func clamp(_ value: CGFloat, _ lower: CGFloat, _ upper: CGFloat) -> CGFloat {
    min(max(value, lower), upper)
}

nonisolated extension Sequence where Element == CGFloat {
    var total: CGFloat {
        var sum: CGFloat = 0
        for value in self { sum += value }
        return sum
    }
}
