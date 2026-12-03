import SwiftUI

enum Effects {
    static func blendMode(_ name: String?) -> BlendMode? {
        switch name {
        case "normal": .normal
        case "multiply": .multiply
        case "screen": .screen
        case "overlay": .overlay
        case "darken": .darken
        case "lighten": .lighten
        case "color-dodge": .colorDodge
        case "color-burn": .colorBurn
        case "soft-light": .softLight
        case "hard-light": .hardLight
        case "difference": .difference
        case "exclusion": .exclusion
        case "hue": .hue
        case "saturation": .saturation
        case "color": .color
        case "luminosity": .luminosity
        case "plus-lighter": .plusLighter
        case "plus-darker": .plusDarker
        default: nil
        }
    }

    static func shape(_ value: JSONValue?) -> AnyShape? {
        switch value {
        case .string("rectangle"): AnyShape(Rectangle())
        case .string("circle"): AnyShape(Circle())
        case .string("capsule"): AnyShape(Capsule(style: .continuous))
        case .string("ellipse"): AnyShape(Ellipse())
        case let .number(radius): AnyShape(RoundedRectangle(cornerRadius: max(radius, 0), style: .continuous))
        case let .object(options): shape(options)
        default: nil
        }
    }

    static func cornerStyle(_ value: JSONValue?) -> RoundedCornerStyle {
        value?.string == "circular" ? .circular : .continuous
    }

    private static func shape(_ options: [String: JSONValue]) -> AnyShape? {
        if let data = options["d"]?.string {
            return AnyShape(SVGShape(path: SVGPathCache.path(data), viewBox: SVGShape.viewBox(options["viewBox"]?.string)))
        }
        let corners = ["topLeading", "bottomLeading", "bottomTrailing", "topTrailing"].map { max(options[$0]?.number ?? 0, 0) }
        guard corners.contains(where: { $0 > 0 }) else { return nil }
        return AnyShape(
            UnevenRoundedRectangle(
                cornerRadii: RectangleCornerRadii(
                    topLeading: corners[0], bottomLeading: corners[1], bottomTrailing: corners[2], topTrailing: corners[3]
                ),
                style: .continuous
            ))
    }

    struct Border {
        let style: AnyShapeStyle
        let widths: EdgeInsets
    }

    struct Ring {
        let style: AnyShapeStyle
        let width: CGFloat
    }

    static func ring(_ value: JSONValue?) -> Ring? {
        guard case let .object(options) = value, let width = options["width"]?.number, width > 0 else { return nil }
        return Ring(style: Palette.style(options["color"]) ?? AnyShapeStyle(.foreground), width: CGFloat(width))
    }

    static func border(_ value: JSONValue?) -> Border? {
        switch value {
        case .string:
            return Palette.style(value).map { Border(style: $0, widths: uniform(1)) }
        case let .object(options):
            let style = Palette.style(options["color"]) ?? AnyShapeStyle(.separator)
            return Border(style: style, widths: widths(options["width"]))
        default:
            return nil
        }
    }

    private static func widths(_ value: JSONValue?) -> EdgeInsets {
        guard case let .object(edges) = value else { return uniform(max(CGFloat(value?.number ?? 1), 0)) }
        func width(_ name: String) -> CGFloat { max(CGFloat(edges[name]?.number ?? 0), 0) }
        return EdgeInsets(top: width("top"), leading: width("leading"), bottom: width("bottom"), trailing: width("trailing"))
    }

    private static func uniform(_ width: CGFloat) -> EdgeInsets {
        EdgeInsets(top: width, leading: width, bottom: width, trailing: width)
    }

    struct Shadow: Equatable {
        let color: Color
        let radius: CGFloat
        let x: CGFloat
        let y: CGFloat
    }

    static func shadow(_ value: JSONValue?) -> Shadow? {
        let fallback = Color.black.opacity(0.33)
        switch value {
        case let .number(radius):
            return Shadow(color: fallback, radius: max(radius, 0), x: 0, y: 0)
        case let .object(options):
            return Shadow(
                color: Palette.color(options["color"]?.string) ?? fallback,
                radius: max(options["radius"]?.number ?? 4, 0),
                x: options["x"]?.number ?? 0,
                y: options["y"]?.number ?? 0
            )
        default:
            return nil
        }
    }

    struct BoxShadow: Equatable {
        let color: Color?
        let x: CGFloat
        let y: CGFloat
        let blur: CGFloat
        let spread: CGFloat
        let isInset: Bool
    }

    static func boxShadows(_ value: JSONValue?) -> Array<BoxShadow> {
        let layers: Array<JSONValue>
        switch value {
        case let .array(items): layers = items
        case let .object(options): layers = [.object(options)]
        default: layers = []
        }
        var shadows: Array<BoxShadow> = []
        for case let .object(options) in layers {
            shadows.append(
                BoxShadow(
                    color: Palette.color(options["color"]?.string), x: options["x"]?.number ?? 0, y: options["y"]?.number ?? 0,
                    blur: max(options["blur"]?.number ?? 0, 0), spread: options["spread"]?.number ?? 0,
                    isInset: options["inset"]?.isTrue == true))
        }
        return shadows
    }

    enum BoxShape {
        case rounded(RectangleCornerRadii, RoundedCornerStyle)
        case shape(AnyShape)

        init(_ attributes: [String: JSONValue]) {
            switch attributes["clipshape"] {
            case .string("rectangle"):
                self = .rounded(RectangleCornerRadii(), .continuous)
            case let .number(radius):
                self = .rounded(Self.uniform(radius), .continuous)
            case let .object(options) where options["d"] == nil:
                let corners = ["topLeading", "bottomLeading", "bottomTrailing", "topTrailing"].map {
                    max(options[$0]?.number ?? 0, 0)
                }
                self = .rounded(
                    RectangleCornerRadii(
                        topLeading: corners[0], bottomLeading: corners[1], bottomTrailing: corners[2], topTrailing: corners[3]),
                    .continuous)
            case let value:
                if let shape = Effects.shape(value) {
                    self = .shape(shape)
                } else {
                    self = .rounded(
                        Self.uniform(attributes["radius"]?.number ?? 0), Effects.cornerStyle(attributes["cornerstyle"]))
                }
            }
        }

        private static func uniform(_ radius: Double) -> RectangleCornerRadii {
            let radius = max(radius, 0)
            return RectangleCornerRadii(topLeading: radius, bottomLeading: radius, bottomTrailing: radius, topTrailing: radius)
        }

        static func spread(radius: CGFloat, by distance: CGFloat) -> CGFloat {
            guard radius > 0 else { return 0 }
            guard distance > radius else { return max(radius + distance, 0) }
            return radius + distance * (1 + pow(radius / distance - 1, 3))
        }

        func path(in rect: CGRect, spread distance: CGFloat) -> Path {
            let frame = rect.insetBy(dx: -distance, dy: -distance)
            guard frame.width > 0, frame.height > 0 else { return Path() }
            switch self {
            case let .rounded(radii, style):
                let spread = RectangleCornerRadii(
                    topLeading: Self.spread(radius: radii.topLeading, by: distance),
                    bottomLeading: Self.spread(radius: radii.bottomLeading, by: distance),
                    bottomTrailing: Self.spread(radius: radii.bottomTrailing, by: distance),
                    topTrailing: Self.spread(radius: radii.topTrailing, by: distance))
                return UnevenRoundedRectangle(cornerRadii: spread, style: style).path(in: frame)
            case let .shape(shape):
                return shape.path(in: frame)
            }
        }
    }

    static func edges(_ value: JSONValue?) -> Edge.Set? {
        switch value {
        case let .string(name): edge(name)
        case let .array(names):
            union(names.compactMap { $0.string.flatMap(edge) })
        default: nil
        }
    }

    private static func union(_ sets: Array<Edge.Set>) -> Edge.Set? {
        guard !sets.isEmpty else { return nil }
        var edges = Edge.Set()
        for set in sets { edges.formUnion(set) }
        return edges
    }

    private static func edge(_ name: String) -> Edge.Set? {
        switch name {
        case "all": .all
        case "top": .top
        case "bottom": .bottom
        case "leading": .leading
        case "trailing": .trailing
        case "horizontal": .horizontal
        case "vertical": .vertical
        default: nil
        }
    }

    struct SafeArea: Equatable {
        let regions: SafeAreaRegions
        let edges: Edge.Set
    }

    static func ignoredSafeArea(_ value: JSONValue?) -> SafeArea? {
        func regions(_ name: String?) -> SafeAreaRegions? {
            switch name {
            case "all": .all
            case "container": .container
            case "keyboard": .keyboard
            default: nil
            }
        }
        switch value {
        case .bool(true), .string(""): return SafeArea(regions: .all, edges: .all)
        case let .string(name) where name != "all" && regions(name) != nil:
            return SafeArea(regions: regions(name) ?? .all, edges: .all)
        case .string, .array:
            return edges(value).map { SafeArea(regions: .all, edges: $0) }
        case let .object(options):
            return SafeArea(regions: regions(options["regions"]?.string) ?? .all, edges: edges(options["edges"]) ?? .all)
        default:
            return nil
        }
    }
}

struct Decorations: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let shadow = Effects.shadow(attributes["shadow"])
        let ring = Effects.ring(attributes["ring"])
        content
            .clipShape(
                Unclipped(
                    shape: Effects.shape(attributes["clipshape"]) ?? (attributes["clipped"]?.isTrue == true ? AnyShape(Rectangle()) : nil))
            )
            .shadow(color: shadow?.color ?? .clear, radius: shadow?.radius ?? 0, x: shadow?.x ?? 0, y: shadow?.y ?? 0)
            .background {
                let outer = Effects.boxShadows(attributes["boxshadow"]).filter { !$0.isInset }
                if !outer.isEmpty { BoxShadows(layers: outer, shape: Effects.BoxShape(attributes), isInset: false) }
            }
            .blur(radius: max(attributes["blur"]?.number ?? 0, 0))
            .gated(attributes["backgroundextensioneffect"]?.isTrue == true) { $0.modifier(BackgroundExtension()) }
            .gated(node.modifiers.contains(.masked)) { view in
                view.mask {
                    if let mask = CSSMask(attributes["mask"]) { mask } else { Unclipped(shape: nil) }
                }
            }
            .ifLet(Effects.shape(attributes["contentshape"])) { $0.contentShape($1) }
            .overlay {
                if let ring {
                    RingStroke(
                        width: ring.width, radius: max(CGFloat(attributes["radius"]?.number ?? 0), 0),
                        style: Effects.cornerStyle(attributes["cornerstyle"])
                    )
                    .stroke(ring.style, lineWidth: ring.width)
                    .allowsHitTesting(false)
                }
            }
    }
}

struct Availability: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let ignored = Effects.ignoredSafeArea(attributes["ignoressafearea"])
        content
            .disabled(attributes["disabled"]?.isTrue == true)
            .allowsHitTesting(attributes["hittestable"]?.isTrue ?? true)
            .gated(attributes["hidden"]?.isTrue == true) { $0.hidden() }
            .ignoresSafeArea(ignored?.regions ?? [], edges: ignored?.edges ?? [])
    }
}

struct SafeAreaInsets: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let margins = Edges(node.attributes["contentmargins"])
        content
            .contentMargins(margins?.top == nil ? [] : .top, Styles.padding(margins?.top), for: .scrollContent)
            .contentMargins(margins?.leading == nil ? [] : .leading, Styles.padding(margins?.leading), for: .scrollContent)
            .contentMargins(margins?.bottom == nil ? [] : .bottom, Styles.padding(margins?.bottom), for: .scrollContent)
            .contentMargins(margins?.trailing == nil ? [] : .trailing, Styles.padding(margins?.trailing), for: .scrollContent)
            .modifier(EdgeAttachment(edge: .top, inset: attachment("safeareainset", on: "top"), bar: attachment("safeareabar", on: "top")))
            .modifier(
                EdgeAttachment(
                    edge: .bottom, inset: attachment("safeareainset", on: "bottom"), bar: attachment("safeareabar", on: "bottom"))
            )
            .modifier(
                EdgeAttachment(
                    edge: .leading, inset: attachment("safeareainset", on: "leading"), bar: attachment("safeareabar", on: "leading"))
            )
            .modifier(
                EdgeAttachment(
                    edge: .trailing, inset: attachment("safeareainset", on: "trailing"), bar: attachment("safeareabar", on: "trailing"))
            )
            .safeAreaPadding(Geometry.insets(node.attributes["safeareapadding"]) ?? EdgeInsets())
    }

    private func attachment(_ name: String, on edge: String) -> Node? {
        node.children.first { $0.kind == .element && $0.name == name && ($0.attributes["edge"]?.string ?? "bottom") == edge }
    }
}

private struct EdgeAttachment: ViewModifier {
    let edge: Edge
    let inset: Node?
    let bar: Node?

    func body(content: Content) -> some View {
        content
            .ifLet(inset) { view, inset in Self.attached(view, inset, edge: edge, isBar: false) }
            .ifLet(bar) { view, bar in Self.attached(view, bar, edge: edge, isBar: true) }
    }

    @ViewBuilder
    private static func attached(_ content: some View, _ node: Node, edge: Edge, isBar: Bool) -> some View {
        let spacing = node.attributes["spacing"]?.number.map { CGFloat($0) }
        let alignment = node.attributes["alignment"]?.string
        switch edge {
        case .top, .bottom:
            let side: VerticalEdge = edge == .top ? .top : .bottom
            let horizontal = Styles.horizontalAlignment(alignment)
            let children = Children(node: node).fixedSize(horizontal: false, vertical: true)
            if isBar, #available(iOS 26, macOS 26, visionOS 26, *) {
                content.safeAreaBar(edge: side, alignment: horizontal, spacing: spacing) { children }
            } else {
                content.safeAreaInset(edge: side, alignment: horizontal, spacing: spacing) { children }
            }
        case .leading, .trailing:
            let side: HorizontalEdge = edge == .leading ? .leading : .trailing
            let vertical = Styles.verticalAlignment(alignment)
            let children = Children(node: node).fixedSize(horizontal: true, vertical: false)
            if isBar, #available(iOS 26, macOS 26, visionOS 26, *) {
                content.safeAreaBar(edge: side, alignment: vertical, spacing: spacing) { children }
            } else {
                content.safeAreaInset(edge: side, alignment: vertical, spacing: spacing) { children }
            }
        }
    }
}

private struct BackgroundExtension: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26, macOS 26, visionOS 26, *) {
            content.backgroundExtensionEffect()
        } else {
            content
        }
    }
}

struct Unclipped: Shape {
    let shape: AnyShape?

    nonisolated func path(in rect: CGRect) -> Path {
        shape?.path(in: rect) ?? Path(rect.insetBy(dx: -1e6, dy: -1e6))
    }
}

struct BoxShadows: View {
    let layers: Array<Effects.BoxShadow>
    let shape: Effects.BoxShape
    let isInset: Bool
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        let margin =
            isInset ? 0 : layers.map { max(abs($0.x), abs($0.y)) + max($0.spread, 0) + $0.blur * 1.5 }.max() ?? 0
        Canvas { context, size in
            let box = CGRect(origin: .zero, size: size).insetBy(dx: margin, dy: margin)
            let hidden = isInset ? 0 : -1 / displayScale
            context.clip(to: shape.path(in: box, spread: hidden), options: isInset ? [] : .inverse)
            for layer in layers.reversed() {
                var drawing = context
                if layer.blur > 0 { drawing.addFilter(.blur(radius: layer.blur / 2)) }
                let moved = box.offsetBy(dx: layer.x, dy: layer.y)
                let shading = layer.color.map { GraphicsContext.Shading.color($0) } ?? .style(.foreground)
                if isInset {
                    let reach = abs(layer.x) + abs(layer.y) + abs(layer.spread) + layer.blur * 2 + 1
                    var path = Path(box.insetBy(dx: -reach, dy: -reach))
                    path.addPath(shape.path(in: moved, spread: -layer.spread))
                    drawing.fill(path, with: shading, style: FillStyle(eoFill: true))
                } else {
                    drawing.fill(shape.path(in: moved, spread: layer.spread), with: shading)
                }
            }
        }
        .padding(-margin)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

struct Lightening: ViewModifier {
    let amount: Double

    func body(content: Content) -> some View {
        let scale = 1 + max(amount, 0)
        content.compositingGroup().colorMultiply(Color(.sRGB, red: scale, green: scale, blue: scale))
    }
}

struct BorderBand: ViewModifier {
    let attributes: [String: JSONValue]
    var isInset = true

    func body(content: Content) -> some View {
        let isBorderBox = attributes["boxsizing"]?.string == "border-box"
        let border = Effects.border(attributes["border"])
        content
            .padding(isBorderBox || !isInset ? EdgeInsets() : border?.widths ?? EdgeInsets())
            .overlay {
                if let border {
                    BorderRing(
                        widths: border.widths, radius: max(CGFloat(attributes["radius"]?.number ?? 0), 0),
                        style: Effects.cornerStyle(attributes["cornerstyle"])
                    )
                    .fill(border.style, style: FillStyle(eoFill: true))
                    .allowsHitTesting(false)
                }
            }
    }
}

struct BorderRing: Shape {
    let widths: EdgeInsets
    let radius: CGFloat
    let style: RoundedCornerStyle

    nonisolated func path(in rect: CGRect) -> Path {
        var path = Path(roundedRect: rect, cornerSize: CGSize(width: radius, height: radius), style: style)
        let inner = CGRect(
            x: rect.minX + widths.leading,
            y: rect.minY + widths.top,
            width: rect.width - widths.leading - widths.trailing,
            height: rect.height - widths.top - widths.bottom
        )
        let inset = CGSize(
            width: max(radius - max(widths.leading, widths.trailing), 0),
            height: max(radius - max(widths.top, widths.bottom), 0)
        )
        path.addPath(Path(roundedRect: inner, cornerSize: inset, style: style))
        return path
    }
}

struct RingStroke: Shape {
    let width: CGFloat
    let radius: CGFloat
    let style: RoundedCornerStyle

    nonisolated func path(in rect: CGRect) -> Path {
        Path(
            roundedRect: rect.insetBy(dx: -width / 2, dy: -width / 2),
            cornerSize: CGSize(width: radius + width / 2, height: radius + width / 2), style: style)
    }
}

struct CSSMask: View {
    let layers: Array<[String: JSONValue]>

    init?(_ value: JSONValue?) {
        guard case let .array(items) = value else { return nil }
        layers = items.compactMap { if case let .object(layer) = $0 { layer } else { nil } }
        if layers.isEmpty { return nil }
    }

    var body: some View {
        Canvas { context, size in
            for (index, layer) in layers.enumerated() {
                if index > 0 { context.blendMode = .destinationIn }
                Self.draw(layer, in: context, size: size)
            }
        }
    }

    private static func draw(_ layer: [String: JSONValue], in context: GraphicsContext, size: CGSize) {
        let bounds = CGRect(origin: .zero, size: size)
        if case let .array(stops) = layer["linear"] {
            let radians = (layer["angle"]?.number ?? 180) * .pi / 180
            let direction = CGVector(dx: sin(radians), dy: -cos(radians))
            let length = abs(size.width * direction.dx) + abs(size.height * direction.dy)
            guard length > 0 else { return }
            let center = CGPoint(x: size.width / 2, y: size.height / 2)
            let start = CGPoint(x: center.x - direction.dx * length / 2, y: center.y - direction.dy * length / 2)
            let end = CGPoint(x: center.x + direction.dx * length / 2, y: center.y + direction.dy * length / 2)
            context.fill(
                Path(bounds), with: .linearGradient(gradient(stops, length: length), startPoint: start, endPoint: end))
        } else if case let .array(stops) = layer["radial"] {
            var center = CGPoint(x: size.width / 2, y: size.height / 2)
            if case let .array(at) = layer["center"], at.count == 2, let x = at[0].number, let y = at[1].number {
                center = CGPoint(x: x * size.width, y: y * size.height)
            }
            let (rx, ry) = radii(of: layer, center: center, size: size)
            guard rx > 0, ry > 0 else { return }
            var ellipse = context
            ellipse.translateBy(x: center.x, y: center.y)
            ellipse.scaleBy(x: 1, y: ry / rx)
            let covered = CGRect(x: -center.x, y: -center.y * rx / ry, width: size.width, height: size.height * rx / ry)
            ellipse.fill(
                Path(covered), with: .radialGradient(gradient(stops, length: rx), center: .zero, startRadius: 0, endRadius: rx))
        }
    }

    private static func radii(of layer: [String: JSONValue], center: CGPoint, size: CGSize) -> (CGFloat, CGFloat) {
        let horizontal = (center.x, size.width - center.x)
        let vertical = (center.y, size.height - center.y)
        let sizing = layer["size"]?.string ?? "farthest-corner"
        let isClosest = sizing.hasPrefix("closest")
        let dx = isClosest ? min(abs(horizontal.0), abs(horizontal.1)) : max(abs(horizontal.0), abs(horizontal.1))
        let dy = isClosest ? min(abs(vertical.0), abs(vertical.1)) : max(abs(vertical.0), abs(vertical.1))
        let isCorner = sizing.hasSuffix("corner")
        if layer["shape"]?.string == "circle" {
            let radius = isCorner ? (dx * dx + dy * dy).squareRoot() : isClosest ? min(dx, dy) : max(dx, dy)
            return (radius, radius)
        }
        guard isCorner, dy > 0 else { return (dx, dy) }
        let ratio = dx / dy
        let rx = (dx * dx + dy * dy * ratio * ratio).squareRoot()
        return (rx, rx / ratio)
    }

    private static func gradient(_ stops: Array<JSONValue>, length: CGFloat) -> Gradient {
        var resolved: Array<Gradient.Stop> = []
        var previous: CGFloat = 0
        for (index, item) in stops.enumerated() {
            guard case let .object(stop) = item else { continue }
            let fallback = stops.count == 1 ? 0 : CGFloat(index) / CGFloat(stops.count - 1)
            let location = stop["location"]?.number.map { CGFloat($0) } ?? stop["offset"]?.number.map { CGFloat($0) / length } ?? fallback
            previous = max(previous, location)
            resolved.append(Gradient.Stop(color: Palette.color(stop["color"]?.string) ?? .black, location: previous))
        }
        return Gradient(stops: resolved)
    }
}
