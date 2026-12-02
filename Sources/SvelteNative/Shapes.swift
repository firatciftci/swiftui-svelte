import SwiftUI

struct ShapeElement: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        let corners = Effects.cornerStyle(attributes["cornerstyle"])
        switch node.name {
        case "roundedrectangle":
            draw(RoundedRectangle(cornerRadius: attributes["cornerradius"]?.number ?? 8, style: corners))
        case "unevenroundedrectangle":
            draw(
                UnevenRoundedRectangle(
                    cornerRadii: RectangleCornerRadii(
                        topLeading: attributes["topleading"]?.number ?? 0,
                        bottomLeading: attributes["bottomleading"]?.number ?? 0,
                        bottomTrailing: attributes["bottomtrailing"]?.number ?? 0,
                        topTrailing: attributes["toptrailing"]?.number ?? 0
                    ),
                    style: corners
                ))
        case "circleshape":
            draw(Circle())
        case "ellipseshape":
            draw(Ellipse())
        case "capsule":
            draw(Capsule(style: corners))
        case "pathshape":
            draw(
                SVGShape(
                    path: SVGPathCache.path(attributes["d"]?.string ?? ""),
                    viewBox: SVGShape.viewBox(attributes["viewBox"]?.string)
                ))
        default:
            draw(Rectangle())
        }
    }

    @ViewBuilder private func draw(_ shape: some InsettableShape) -> some View {
        let attributes = node.attributes
        let fillStyle = FillStyle(eoFill: attributes["fillrule"]?.string == "evenodd")
        let fill = Palette.style(attributes["fill"])
        let strokeStyle = Self.strokeStyle(attributes)
        if let border = Palette.style(attributes["strokeborder"]) {
            if let fill {
                shape.fill(fill, style: fillStyle).strokeBorder(border, style: strokeStyle)
            } else {
                shape.strokeBorder(border, style: strokeStyle)
            }
        } else if let stroke = Palette.style(attributes["stroke"]) {
            if let fill {
                shape.fill(fill, style: fillStyle).stroke(stroke, style: strokeStyle)
            } else {
                shape.stroke(stroke, style: strokeStyle)
            }
        } else if let fill {
            shape.fill(fill, style: fillStyle)
        } else {
            shape.fill(style: fillStyle)
        }
    }

    static func strokeStyle(_ attributes: [String: JSONValue]) -> StrokeStyle {
        var dash: Array<CGFloat> = []
        if case let .array(values) = attributes["dash"] {
            for value in values { if let length = value.number { dash.append(CGFloat(length)) } }
        }
        let cap: CGLineCap =
            switch attributes["linecap"]?.string {
            case "round": .round
            case "square": .square
            default: .butt
            }
        let join: CGLineJoin =
            switch attributes["linejoin"]?.string {
            case "round": .round
            case "bevel": .bevel
            default: .miter
            }
        return StrokeStyle(
            lineWidth: attributes["linewidth"]?.number ?? 1,
            lineCap: cap,
            lineJoin: join,
            dash: dash,
            dashPhase: attributes["dashphase"]?.number ?? 0
        )
    }
}

nonisolated struct SVGShape: InsettableShape {
    let path: Path
    let viewBox: CGRect?

    func inset(by amount: CGFloat) -> InsetShape<Self> {
        InsetShape(base: self, amount: amount)
    }

    func path(in rect: CGRect) -> Path {
        guard let viewBox, viewBox.width > 0, viewBox.height > 0 else { return path }
        let scale = min(rect.width / viewBox.width, rect.height / viewBox.height)
        let transform = CGAffineTransform(
            translationX: rect.minX + (rect.width - viewBox.width * scale) / 2 - viewBox.minX * scale,
            y: rect.minY + (rect.height - viewBox.height * scale) / 2 - viewBox.minY * scale
        )
        .scaledBy(x: scale, y: scale)
        return path.applying(transform)
    }

    static func viewBox(_ value: String?) -> CGRect? {
        guard let value else { return nil }
        let numbers = value.split(whereSeparator: { $0 == " " || $0 == "," }).compactMap { Double($0) }
        guard numbers.count == 4 else { return nil }
        return CGRect(x: numbers[0], y: numbers[1], width: numbers[2], height: numbers[3])
    }
}

@MainActor enum SVGPathCache {
    private static var paths: [String: Path] = [:]

    static func path(_ data: String) -> Path {
        if let path = paths[data] { return path }
        let path = SVGPath.parse(data)
        if paths.count >= 256 { paths.removeAll() }
        paths[data] = path
        return path
    }
}

nonisolated struct InsetShape<Base: Shape>: InsettableShape {
    let base: Base
    let amount: CGFloat

    func path(in rect: CGRect) -> Path {
        base.path(in: rect.insetBy(dx: amount, dy: amount))
    }

    func inset(by amount: CGFloat) -> Self {
        Self(base: base, amount: self.amount + amount)
    }
}
