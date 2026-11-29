import SwiftUI
import Synchronization

enum SpanTapKey: AttributedStringKey {
    typealias Value = Int
    static let name = "SvelteSwiftUI.spanTap"
}

enum SpanHoverKey: AttributedStringKey {
    typealias Value = Int
    static let name = "SvelteSwiftUI.spanHover"
}

nonisolated struct TextSpan: TextAttribute {
    let tap: Int?
    let hover: Int?
}

struct InteractiveSpan: Equatable {
    let id: Int
    let label: String
    let taps: Bool
    let hovers: Bool
}

extension Styles {
    static func spanText(_ string: AttributedString) -> Text {
        let runs = string.runs[SpanTapKey.self, SpanHoverKey.self, RevealWordKey.self]
        guard runs.contains(where: { $0.0 != nil || $0.1 != nil || $0.2 != nil }) else { return Text(string) }
        var result = Text(verbatim: "")
        for (tap, hover, word, range) in runs {
            var segment = AttributedString(string[range])
            segment[SpanTapKey.self] = nil
            segment[SpanHoverKey.self] = nil
            segment[RevealWordKey.self] = nil
            var piece = Text(segment)
            if tap != nil || hover != nil { piece = piece.customAttribute(TextSpan(tap: tap, hover: hover)) }
            if let word { piece = piece.customAttribute(RevealWord(index: word)) }
            result = Text("\(result)\(piece)")
        }
        return result
    }

    static func interactiveSpans(_ children: Array<Node>) -> Array<InteractiveSpan> {
        var spans: Array<InteractiveSpan> = []
        for child in children where child.kind == .element && Markup.inline.contains(child.name) {
            let taps = child.listens(to: "tap")
            let hovers = child.listens(to: "hover")
            if taps || hovers { spans.append(InteractiveSpan(id: child.id, label: label(of: child), taps: taps, hovers: hovers)) }
            spans += interactiveSpans(child.children)
        }
        return spans
    }

    private static func label(of node: Node) -> String {
        var label = ""
        for child in node.children {
            switch child.kind {
            case .text: label += child.text
            case .element: label += Self.label(of: child)
            case .fragment: continue
            }
        }
        return Whitespace.normal.collapsed(label).trimmingCharacters(in: .whitespaces)
    }
}

nonisolated struct SpanBox: Equatable {
    let span: TextSpan
    var rect: CGRect
    let line: Int
}

extension TextSpan: Equatable {}

nonisolated final class SpanGeometry: Sendable {
    private let state = Mutex<Array<SpanBox>>([])

    func record(_ boxes: Array<SpanBox>) {
        state.withLock { $0 = boxes }
    }

    static func boxes(in layout: Text.Layout) -> Array<SpanBox> {
        var boxes: Array<SpanBox> = []
        for (index, line) in layout.enumerated() {
            for run in line {
                guard let span = run[TextSpan.self] else { continue }
                let rect = run.typographicBounds.rect
                if let last = boxes.last, last.span == span, last.line == index {
                    boxes[boxes.count - 1].rect = last.rect.union(rect)
                } else {
                    boxes.append(SpanBox(span: span, rect: rect, line: index))
                }
            }
        }
        return boxes
    }

    func hit(_ point: CGPoint, _ target: KeyPath<TextSpan, Int?>) -> Int? {
        state.withLock { boxes in boxes.first { $0.rect.contains(point) && $0.span[keyPath: target] != nil }?.span[keyPath: target] }
    }

    func rects(of id: Int, _ target: KeyPath<TextSpan, Int?>) -> Array<CGRect> {
        state.withLock { boxes in
            var lines: Array<(line: Int, rect: CGRect)> = []
            for box in boxes where box.span[keyPath: target] == id {
                if let last = lines.last, last.line == box.line {
                    lines[lines.count - 1].rect = last.rect.union(box.rect)
                } else {
                    lines.append((box.line, box.rect))
                }
            }
            return lines.map(\.rect)
        }
    }

    @MainActor static func payload(location: CGPoint, rects: Array<CGRect>, origin: CGPoint) -> JSONValue {
        guard case let .object(fields) = Gestures.point(relative(location, to: rects)) else { return .null }
        return framed(fields, rects: rects, origin: origin)
    }

    @MainActor static func hoverPayload(phase: String, location: CGPoint?, rects: Array<CGRect>, origin: CGPoint) -> JSONValue {
        var fields: [String: JSONValue] = ["phase": .string(phase)]
        if let location { fields["location"] = Gestures.point(relative(location, to: rects)) }
        return framed(fields, rects: rects, origin: origin)
    }

    private static func union(_ rects: Array<CGRect>) -> CGRect? {
        guard var union = rects.first else { return nil }
        for line in rects.dropFirst() { union = union.union(line) }
        return union
    }

    private static func relative(_ point: CGPoint, to rects: Array<CGRect>) -> CGPoint {
        guard let union = union(rects) else { return point }
        return CGPoint(x: point.x - union.minX, y: point.y - union.minY)
    }

    @MainActor private static func framed(_ fields: [String: JSONValue], rects: Array<CGRect>, origin: CGPoint) -> JSONValue {
        let moved = rects.map { $0.offsetBy(dx: origin.x, dy: origin.y) }
        guard let union = union(moved) else { return .object(fields) }
        return .object(fields.merging(["rect": rect(union), "rects": .array(moved.map(rect))]) { $1 })
    }

    @MainActor private static func rect(_ rect: CGRect) -> JSONValue {
        [
            "x": .number(Gestures.rounded(rect.minX)), "y": .number(Gestures.rounded(rect.minY)),
            "width": .number(Gestures.rounded(rect.width)), "height": .number(Gestures.rounded(rect.height)),
        ]
    }
}

nonisolated struct TextDrawing: TextRenderer {
    var geometry: SpanGeometry?
    var reveal: TextReveal?

    var animatableData: Double {
        get { reveal?.progress ?? 1 }
        set { reveal?.progress = newValue }
    }

    func draw(layout: Text.Layout, in context: inout GraphicsContext) {
        geometry?.record(SpanGeometry.boxes(in: layout))
        if let reveal {
            reveal.draw(layout, in: &context)
        } else {
            for line in layout { context.draw(line) }
        }
    }
}

struct SpanEvents: ViewModifier {
    let spans: Array<InteractiveSpan>
    var reveal: TextReveal?
    @Environment(SvelteRuntime.self) private var runtime
    @State private var geometry = SpanGeometry()
    @State private var origin = CGPoint.zero
    @State private var hovered: Int?

    func body(content: Content) -> some View {
        let tappable = spans.filter(\.taps)
        content
            .textRenderer(TextDrawing(geometry: geometry, reveal: reveal))
            .onGeometryChange(for: CGPoint.self) {
                $0.frame(in: .global).origin
            } action: {
                origin = $0
            }
            .simultaneousGesture(
                SpatialTapGesture().onEnded { tap(at: $0.location) }, including: Gestures.mask(!tappable.isEmpty)
            )
            .onContinuousHover { phase in
                guard spans.contains(where: \.hovers) else { return }
                switch phase {
                case let .active(location): hover(to: geometry.hit(location, \.hover), at: location)
                case .ended: hover(to: nil, at: nil)
                }
            }
            .accessibilityActions {
                ForEach(tappable, id: \.id) { span in
                    Button(span.label) { tap(span.id, at: nil) }
                }
            }
    }

    static func hoverPhases(from old: Int?, to new: Int?) -> Array<(id: Int, phase: String)> {
        if let old, old == new { return [(old, "move")] }
        var phases: Array<(id: Int, phase: String)> = []
        if let old { phases.append((old, "exit")) }
        if let new { phases.append((new, "enter")) }
        return phases
    }

    private func tap(at location: CGPoint) {
        guard let id = geometry.hit(location, \.tap) else { return }
        tap(id, at: location)
    }

    private func tap(_ id: Int, at location: CGPoint?) {
        let rects = geometry.rects(of: id, \.tap)
        let point = location ?? rects.first.map { CGPoint(x: $0.midX, y: $0.midY) } ?? .zero
        runtime.dispatch(id, "tap", SpanGeometry.payload(location: point, rects: rects, origin: origin))
    }

    private func hover(to id: Int?, at location: CGPoint?) {
        for (span, phase) in Self.hoverPhases(from: hovered, to: id) {
            let isExit = phase == "exit"
            let payload = SpanGeometry.hoverPayload(
                phase: phase, location: isExit ? nil : location, rects: isExit ? [] : geometry.rects(of: span, \.hover), origin: origin)
            runtime.dispatch(span, "hover", payload)
        }
        hovered = id
    }
}
