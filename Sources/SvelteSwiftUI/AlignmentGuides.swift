import SwiftUI

nonisolated enum AlignmentSlot0 {}
nonisolated enum AlignmentSlot1 {}
nonisolated enum AlignmentSlot2 {}
nonisolated enum AlignmentSlot3 {}
nonisolated enum AlignmentSlot4 {}
nonisolated enum AlignmentSlot5 {}
nonisolated enum AlignmentSlot6 {}
nonisolated enum AlignmentSlot7 {}
nonisolated enum AlignmentSlot8 {}
nonisolated enum AlignmentSlot9 {}
nonisolated enum AlignmentSlot10 {}
nonisolated enum AlignmentSlot11 {}
nonisolated enum AlignmentSlot12 {}
nonisolated enum AlignmentSlot13 {}
nonisolated enum AlignmentSlot14 {}
nonisolated enum AlignmentSlot15 {}

nonisolated struct HorizontalSlot<Slot>: AlignmentID {
    static func defaultValue(in dimensions: ViewDimensions) -> CGFloat { dimensions[.leading] }
}

nonisolated struct VerticalSlot<Slot>: AlignmentID {
    static func defaultValue(in dimensions: ViewDimensions) -> CGFloat { dimensions[.top] }
}

enum CustomAlignments {
    static let capacity = 16

    private static let horizontals: Array<HorizontalAlignment> = [
        HorizontalAlignment(HorizontalSlot<AlignmentSlot0>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot1>.self),
        HorizontalAlignment(HorizontalSlot<AlignmentSlot2>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot3>.self),
        HorizontalAlignment(HorizontalSlot<AlignmentSlot4>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot5>.self),
        HorizontalAlignment(HorizontalSlot<AlignmentSlot6>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot7>.self),
        HorizontalAlignment(HorizontalSlot<AlignmentSlot8>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot9>.self),
        HorizontalAlignment(HorizontalSlot<AlignmentSlot10>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot11>.self),
        HorizontalAlignment(HorizontalSlot<AlignmentSlot12>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot13>.self),
        HorizontalAlignment(HorizontalSlot<AlignmentSlot14>.self), HorizontalAlignment(HorizontalSlot<AlignmentSlot15>.self),
    ]

    private static let verticals: Array<VerticalAlignment> = [
        VerticalAlignment(VerticalSlot<AlignmentSlot0>.self), VerticalAlignment(VerticalSlot<AlignmentSlot1>.self),
        VerticalAlignment(VerticalSlot<AlignmentSlot2>.self), VerticalAlignment(VerticalSlot<AlignmentSlot3>.self),
        VerticalAlignment(VerticalSlot<AlignmentSlot4>.self), VerticalAlignment(VerticalSlot<AlignmentSlot5>.self),
        VerticalAlignment(VerticalSlot<AlignmentSlot6>.self), VerticalAlignment(VerticalSlot<AlignmentSlot7>.self),
        VerticalAlignment(VerticalSlot<AlignmentSlot8>.self), VerticalAlignment(VerticalSlot<AlignmentSlot9>.self),
        VerticalAlignment(VerticalSlot<AlignmentSlot10>.self), VerticalAlignment(VerticalSlot<AlignmentSlot11>.self),
        VerticalAlignment(VerticalSlot<AlignmentSlot12>.self), VerticalAlignment(VerticalSlot<AlignmentSlot13>.self),
        VerticalAlignment(VerticalSlot<AlignmentSlot14>.self), VerticalAlignment(VerticalSlot<AlignmentSlot15>.self),
    ]

    static let unusedHorizontal = HorizontalAlignment(HorizontalSlot<Never>.self)
    static let unusedVertical = VerticalAlignment(VerticalSlot<Never>.self)

    private static var slots: [String: Int] = [:]

    static func isCustom(_ name: String?) -> Bool {
        name?.hasPrefix("--") == true && name?.count ?? 0 > 2
    }

    static func slot(_ name: String) -> Int? {
        guard isCustom(name) else { return nil }
        if let slot = slots[name] { return slot }
        guard slots.count < capacity else { return nil }
        slots[name] = slots.count
        return slots[name]
    }

    static func horizontal(_ name: String) -> HorizontalAlignment? {
        slot(name).map { horizontals[$0] }
    }

    static func vertical(_ name: String) -> VerticalAlignment? {
        slot(name).map { verticals[$0] }
    }
}

struct AlignmentGuides: ViewModifier, Equatable {
    struct Guide: Equatable {
        nonisolated enum Position: Equatable, Sendable {
            case named(String)
            case points(Double)
        }

        let horizontal: HorizontalAlignment?
        let vertical: VerticalAlignment?
        let at: Position
    }

    private static let horizontalNames: Set<String> = [
        "leading", "center", "trailing", "listRowSeparatorLeading", "listRowSeparatorTrailing",
    ]
    private static let verticalNames: Set<String> = ["top", "center", "bottom", "firstTextBaseline", "lastTextBaseline"]
    private static let horizontalPositions: Set<String> = ["leading", "center", "trailing"]
    private static let perAxis = 4

    let guides: Array<Guide>

    init?(_ value: JSONValue?) {
        let items: Array<JSONValue>
        switch value {
        case let .array(list): items = list
        case let .object(fields): items = [.object(fields)]
        default: return nil
        }
        var guides: Array<Guide> = []
        for item in items {
            guard let guide = Self.guide(item) else { return nil }
            guides.append(guide)
        }
        let horizontals = guides.filter { $0.horizontal != nil }.count
        let verticals = guides.filter { $0.vertical != nil }.count
        guard !guides.isEmpty, horizontals <= Self.perAxis, verticals <= Self.perAxis else { return nil }
        self.guides = guides
    }

    init(guides: Array<Guide>) {
        self.guides = guides
    }

    private static func guide(_ value: JSONValue) -> Guide? {
        guard case let .object(fields) = value, fields.keys.allSatisfy(["id", "at"].contains), let id = fields["id"]?.string else {
            return nil
        }
        let at: Guide.Position
        switch fields["at"] {
        case let .number(points): at = .points(points)
        case let .string(name) where horizontalPositions.contains(name) || verticalNames.contains(name): at = .named(name)
        default: return nil
        }
        let isCustom = CustomAlignments.isCustom(id)
        var horizontal: HorizontalAlignment?
        var vertical: VerticalAlignment?
        if isCustom || horizontalNames.contains(id), at.fits(horizontalPositions) {
            horizontal = isCustom ? CustomAlignments.horizontal(id) : Styles.horizontalAlignment(id)
        }
        if isCustom || verticalNames.contains(id), at.fits(verticalNames) {
            vertical = isCustom ? CustomAlignments.vertical(id) : Styles.verticalAlignment(id)
        }
        guard horizontal != nil || vertical != nil else { return nil }
        return Guide(horizontal: horizontal, vertical: vertical, at: at)
    }

    func body(content: Content) -> some View {
        let horizontal = slots(\.horizontal, unused: CustomAlignments.unusedHorizontal)
        let vertical = slots(\.vertical, unused: CustomAlignments.unusedVertical)
        content
            .alignmentGuide(horizontal[0].alignment) { horizontal[0].at.horizontal(in: $0) }
            .alignmentGuide(horizontal[1].alignment) { horizontal[1].at.horizontal(in: $0) }
            .alignmentGuide(horizontal[2].alignment) { horizontal[2].at.horizontal(in: $0) }
            .alignmentGuide(horizontal[3].alignment) { horizontal[3].at.horizontal(in: $0) }
            .alignmentGuide(vertical[0].alignment) { vertical[0].at.vertical(in: $0) }
            .alignmentGuide(vertical[1].alignment) { vertical[1].at.vertical(in: $0) }
            .alignmentGuide(vertical[2].alignment) { vertical[2].at.vertical(in: $0) }
            .alignmentGuide(vertical[3].alignment) { vertical[3].at.vertical(in: $0) }
    }

    private func slots<Axis>(_ axis: KeyPath<Guide, Axis?>, unused: Axis) -> Array<(alignment: Axis, at: Guide.Position)> {
        var slots: Array<(alignment: Axis, at: Guide.Position)> = []
        for guide in guides {
            if let alignment = guide[keyPath: axis] { slots.append((alignment, guide.at)) }
        }
        while slots.count < Self.perAxis { slots.append((unused, .named("leading"))) }
        return slots
    }
}

nonisolated extension AlignmentGuides.Guide.Position {
    func fits(_ names: Set<String>) -> Bool {
        switch self {
        case let .named(name): names.contains(name)
        case .points: true
        }
    }

    func horizontal(in dimensions: ViewDimensions) -> CGFloat {
        switch self {
        case .named("trailing"): dimensions[.trailing]
        case .named("center"): dimensions[HorizontalAlignment.center]
        case .named: dimensions[.leading]
        case let .points(points): points
        }
    }

    func vertical(in dimensions: ViewDimensions) -> CGFloat {
        switch self {
        case .named("bottom"): dimensions[.bottom]
        case .named("center"): dimensions[VerticalAlignment.center]
        case .named("firstTextBaseline"): dimensions[.firstTextBaseline]
        case .named("lastTextBaseline"): dimensions[.lastTextBaseline]
        case .named: dimensions[.top]
        case let .points(points): points
        }
    }
}
