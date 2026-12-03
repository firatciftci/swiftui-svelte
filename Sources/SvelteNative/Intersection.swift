import SwiftUI

struct Intersection: ViewModifier {
    let node: Node
    @State private var tracker = Tracker()
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let configs = Self.configs(node.attributes["intersection"])
        content
            .onGeometryChange(for: Geometry.self, of: Geometry.init) { geometry in
                tracker.geometry = geometry
                send(configs)
            }
            .onChange(of: configs) { send(configs) }
            .onDisappear {
                tracker.geometry = nil
                send(configs)
            }
    }

    private func send(_ configs: Array<Config>) {
        let geometry = tracker.geometry
        let measures = configs.map { config in
            geometry.map { Measure(frame: $0.frame, root: $0.root.map(config.expanded)) }
        }
        let keys = zip(configs, measures).map { config, measure in measure.map(config.key) ?? -1 }
        guard keys != tracker.keys else { return }
        tracker.keys = keys
        runtime.dispatch(
            node.id, "intersection",
            [
                "rect": Self.rect(geometry?.frame),
                "configs": .array(measures.map { $0?.json ?? Measure.hidden }),
            ])
    }

    static func configs(_ value: JSONValue?) -> Array<Config> {
        guard case let .array(values) = value else { return [] }
        return values.map(Config.init)
    }

    nonisolated static func rect(_ rect: CGRect?) -> JSONValue {
        let rect = rect ?? .zero
        return [
            "x": .number(Gestures.rounded(rect.minX)), "y": .number(Gestures.rounded(rect.minY)),
            "width": .number(Gestures.rounded(rect.width)), "height": .number(Gestures.rounded(rect.height)),
        ]
    }

    final class Tracker {
        var geometry: Geometry?
        var keys: Array<Int>?
    }

    nonisolated struct Config: Equatable {
        var thresholds: Array<Double> = [0]
        var margins: Array<(value: Double, isPercent: Bool)> = Array(repeating: (0, false), count: 4)

        @MainActor init(_ value: JSONValue) {
            if case let .array(numbers) = value["thresholds"], !numbers.isEmpty {
                thresholds = numbers.compactMap(\.number)
            }
            if case let .array(sides) = value["margin"], sides.count == 4 {
                margins = sides.map { side in
                    guard case let .array(pair) = side else { return (0, false) }
                    return (pair.first?.number ?? 0, pair.last?.isTrue == true)
                }
            }
        }

        static func == (lhs: Self, rhs: Self) -> Bool {
            lhs.thresholds == rhs.thresholds
                && zip(lhs.margins, rhs.margins).allSatisfy { $0.value == $1.value && $0.isPercent == $1.isPercent }
        }

        func expanded(_ root: CGRect) -> CGRect {
            func side(_ index: Int, _ length: CGFloat) -> CGFloat {
                let margin = margins[index]
                return margin.isPercent ? length * margin.value / 100 : margin.value
            }
            let top = side(0, root.height)
            let right = side(1, root.width)
            let bottom = side(2, root.height)
            let left = side(3, root.width)
            return CGRect(
                x: root.minX - left, y: root.minY - top, width: root.width + left + right,
                height: root.height + top + bottom)
        }

        func key(_ measure: Measure) -> Int {
            measure.visible == nil ? -1 : thresholds.count { $0 <= measure.ratio }
        }
    }

    nonisolated struct Measure {
        static let hidden: JSONValue = [
            "ratio": 0, "intersecting": false, "intersection": Intersection.rect(nil), "root": .null,
        ]

        let frame: CGRect
        let root: CGRect?
        let visible: CGRect?

        init(frame: CGRect, root: CGRect?) {
            self.frame = frame
            self.root = root
            let shared = root.map { frame.intersection($0) } ?? frame
            visible = shared.isNull ? nil : shared
        }

        var ratio: Double {
            guard let visible else { return 0 }
            let area = frame.width * frame.height
            return area > 0 ? Double(visible.width * visible.height / area) : 1
        }

        var json: JSONValue {
            [
                "ratio": .number(Gestures.rounded(ratio)), "intersecting": .bool(visible != nil),
                "intersection": Intersection.rect(visible), "root": root.map { Intersection.rect($0) } ?? .null,
            ]
        }
    }

    nonisolated struct Geometry: Equatable {
        let frame: CGRect
        let root: CGRect?

        init(_ proxy: GeometryProxy) {
            let frame = proxy.frame(in: .global)
            self.frame = frame
            root = proxy.bounds(of: .scrollView)?.offsetBy(dx: frame.minX, dy: frame.minY)
        }
    }
}
