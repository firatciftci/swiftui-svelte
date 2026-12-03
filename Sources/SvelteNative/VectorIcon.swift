import SwiftUI

struct VectorIcon: Codable, Equatable {
    let viewBox: Array<Double>
    let shapes: Array<VectorIconShape>

    var bounds: CGRect {
        CGRect(x: viewBox[0], y: viewBox[1], width: viewBox[2], height: viewBox[3])
    }

    static func decode(_ json: String) -> Self? {
        guard
            let icon = try? JSONDecoder().decode(Self.self, from: Data(json.utf8)), icon.viewBox.count == 4,
            icon.viewBox[2] > 0, icon.viewBox[3] > 0,
            icon.shapes.allSatisfy({ $0.transform.count == 6 })
        else { return nil }
        return icon
    }

    static func scale(_ viewBox: CGRect, in rect: CGRect) -> CGFloat {
        min(rect.width / viewBox.width, rect.height / viewBox.height)
    }
}

struct VectorIconShape: Codable, Equatable {
    let d: String
    let fill: String
    let stroke: String
    let strokeWidth: Double
    let lineCap: String
    let lineJoin: String
    let fillRule: String
    let opacity: Double
    let transform: Array<Double>

    var matrix: CGAffineTransform {
        CGAffineTransform(a: transform[0], b: transform[1], c: transform[2], d: transform[3], tx: transform[4], ty: transform[5])
    }
}

struct VectorIconView: View {
    let icon: VectorIcon
    let size: CGFloat?
    let strokeWidth: Double?
    @ScaledMetric(relativeTo: .body) private var defaultSize: CGFloat = 17

    var body: some View {
        let side = size ?? defaultSize
        let scale = VectorIcon.scale(icon.bounds, in: CGRect(x: 0, y: 0, width: side, height: side))
        ZStack {
            ForEach(icon.shapes.indices, id: \.self) { index in
                drawn(icon.shapes[index], scale: scale)
            }
        }
        .frame(width: side, height: side)
        .accessibilityElement(children: .ignore)
    }

    @ViewBuilder private func drawn(_ item: VectorIconShape, scale: CGFloat) -> some View {
        let shape = SVGShape(path: SVGPathCache.path(item.d).applying(item.matrix), viewBox: icon.bounds)
        Group {
            if let fill = Self.paint(item.fill) {
                shape.fill(fill, style: FillStyle(eoFill: item.fillRule == "evenodd"))
            }
            if let stroke = Self.paint(item.stroke) {
                shape.stroke(
                    stroke,
                    style: StrokeStyle(
                        lineWidth: (strokeWidth ?? item.strokeWidth) * scale,
                        lineCap: Self.lineCap(item.lineCap),
                        lineJoin: Self.lineJoin(item.lineJoin)))
            }
        }
        .opacity(item.opacity)
    }

    private static func paint(_ value: String) -> AnyShapeStyle? {
        guard value != "none" else { return nil }
        if value.hasPrefix("#"), let color = Palette.color(value) { return AnyShapeStyle(color) }
        return AnyShapeStyle(.foreground)
    }

    private static func lineCap(_ value: String) -> CGLineCap {
        switch value {
        case "round": .round
        case "square": .square
        default: .butt
        }
    }

    private static func lineJoin(_ value: String) -> CGLineJoin {
        switch value {
        case "round": .round
        case "bevel": .bevel
        default: .miter
        }
    }
}

@MainActor enum IconImage {
    private static var rendered: Dictionary<String, Image> = [:]

    static func image(_ attributes: Dictionary<String, JSONValue>, size: CGFloat = 20) -> Image? {
        image(name: attributes["name"]?.string, vector: attributes["vector"]?.string, size: size)
    }

    static func image(key: String?, in table: JSONValue?, size: CGFloat = 20) -> Image? {
        guard let key, case let .object(entries) = table, case let .object(entry) = entries[key] else { return nil }
        return image(entry, size: size)
    }

    static func image(name: String?, vector: String?, size: CGFloat) -> Image? {
        if let vector {
            let key = "\(size) \(vector)"
            if let image = rendered[key] { return image }
            if let image = render(vector, size: size) {
                rendered[key] = image
                return image
            }
        }
        return name.map { Image(systemName: $0) }
    }

    private static func render(_ json: String, size: CGFloat) -> Image? {
        guard let icon = VectorIcon.decode(json) else { return nil }
        let renderer = ImageRenderer(content: VectorIconView(icon: icon, size: size, strokeWidth: nil))
        renderer.scale = 3
        guard let image = renderer.cgImage else { return nil }
        return Image(decorative: image, scale: 3).renderingMode(.template)
    }
}
