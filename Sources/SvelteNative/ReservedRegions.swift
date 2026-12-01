import SwiftUI

nonisolated struct ReservedArea: Equatable, Sendable {
    let kind: String
    let frame: CGRect
    let margins: EdgeInsets
    let isActive: Bool

    var json: JSONValue {
        [
            "kind": .string(kind), "active": .bool(isActive),
            "x": .number(Self.points(frame.minX)), "y": .number(Self.points(frame.minY)),
            "width": .number(Self.points(frame.width)), "height": .number(Self.points(frame.height)),
            "margins": [
                "top": .number(Self.points(margins.top)), "leading": .number(Self.points(margins.leading)),
                "bottom": .number(Self.points(margins.bottom)), "trailing": .number(Self.points(margins.trailing)),
            ],
        ]
    }

    static func json(_ areas: Array<Self>) -> JSONValue {
        .array(areas.map(\.json))
    }

    func moved(by insets: EdgeInsets) -> Self {
        Self(kind: kind, frame: frame.offsetBy(dx: -insets.leading, dy: -insets.top), margins: margins, isActive: isActive)
    }

    static func read(_ proxy: GeometryProxy) -> Array<Self> {
        #if os(iOS) && !targetEnvironment(macCatalyst)
            guard #available(iOS 27.1, *) else { return [] }
            var areas: Array<Self> = []
            for (kind, name) in [(ReservedRegion.Kind.division, "division"), (.occlusion, "occlusion")] {
                for region in proxy.reservedRegions(kind: kind, options: .includeInactive) {
                    areas.append(Self(kind: name, frame: region.frame, margins: region.margins, isActive: region.isActive))
                }
            }
            return overlapping(areas, size: proxy.size)
        #else
            []
        #endif
    }

    static func overlapping(_ areas: Array<Self>, size: CGSize) -> Array<Self> {
        let bounds = CGRect(origin: .zero, size: size)
        return areas.filter { $0.frame.intersects(bounds) }
    }

    private static func points(_ value: CGFloat) -> Double {
        (Double(value) * 100).rounded() / 100
    }
}
