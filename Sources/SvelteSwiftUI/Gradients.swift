import SwiftUI

extension Palette {
    static func gradient(_ options: [String: JSONValue]) -> AnyShapeStyle? {
        if case let .array(items) = options["mesh"] { return mesh(items, options) }
        if let stops = options["linear"].flatMap(gradient) {
            return AnyShapeStyle(
                LinearGradient(
                    gradient: stops,
                    startPoint: UnitPoint(anchor: options["start"]?.string) ?? .top,
                    endPoint: UnitPoint(anchor: options["end"]?.string) ?? .bottom
                ))
        }
        if let stops = options["radial"].flatMap(gradient) {
            return AnyShapeStyle(
                RadialGradient(
                    gradient: stops,
                    center: UnitPoint(anchor: options["center"]?.string) ?? .center,
                    startRadius: options["startRadius"]?.number ?? 0,
                    endRadius: options["endRadius"]?.number ?? 100
                ))
        }
        if let stops = options["angular"].flatMap(gradient) {
            return AnyShapeStyle(
                AngularGradient(
                    gradient: stops,
                    center: UnitPoint(anchor: options["center"]?.string) ?? .center,
                    startAngle: .degrees(options["startAngle"]?.number ?? 0),
                    endAngle: .degrees(options["endAngle"]?.number ?? 360)
                ))
        }
        return nil
    }

    private static func mesh(_ items: Array<JSONValue>, _ options: [String: JSONValue]) -> AnyShapeStyle? {
        guard let width = options["width"]?.integer, width >= 2 else { return nil }
        let height = options["height"]?.integer ?? items.count / width
        guard height >= 2, width * height == items.count, let points = meshPoints(options["points"], width: width, height: height)
        else { return nil }
        var colors: Array<Color> = []
        for item in items {
            guard let color = color(item.string) else { return nil }
            colors.append(color)
        }
        return AnyShapeStyle(
            MeshGradient(
                width: width, height: height, points: points, colors: colors,
                background: color(options["background"]?.string) ?? .clear, smoothsColors: options["smooth"]?.isTrue ?? true))
    }

    static func meshPoints(_ value: JSONValue?, width: Int, height: Int) -> Array<SIMD2<Float>>? {
        var points: Array<SIMD2<Float>> = []
        guard let value else {
            for row in 0..<height {
                for column in 0..<width { points.append(SIMD2(Float(column) / Float(width - 1), Float(row) / Float(height - 1))) }
            }
            return points
        }
        guard case let .array(items) = value, items.count == width * height else { return nil }
        for item in items {
            guard case let .array(pair) = item, pair.count == 2, let x = pair[0].number, let y = pair[1].number else { return nil }
            points.append(SIMD2(Float(x), Float(y)))
        }
        return points
    }

    private static func gradient(_ value: JSONValue) -> Gradient? {
        guard case let .array(items) = value, !items.isEmpty else { return nil }
        var stops: Array<Gradient.Stop> = []
        for (index, item) in items.enumerated() {
            let fallback = items.count == 1 ? 0 : Double(index) / Double(items.count - 1)
            switch item {
            case let .string(name):
                guard let color = color(name) else { return nil }
                stops.append(Gradient.Stop(color: color, location: fallback))
            case let .object(stop):
                guard let color = color(stop["color"]?.string) else { return nil }
                stops.append(Gradient.Stop(color: color, location: stop["location"]?.number ?? fallback))
            default:
                return nil
            }
        }
        return Gradient(stops: stops)
    }
}
