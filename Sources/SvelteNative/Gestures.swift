import SwiftUI

enum Gestures {
    static func mask(_ isEnabled: Bool) -> GestureMask {
        isEnabled ? .all : .subviews
    }

    nonisolated static func point(_ point: CGPoint) -> JSONValue {
        ["x": .number(rounded(point.x)), "y": .number(rounded(point.y))]
    }

    static func vector(_ size: CGSize) -> JSONValue {
        ["x": .number(rounded(size.width)), "y": .number(rounded(size.height))]
    }

    nonisolated static func rounded(_ value: CGFloat) -> Double {
        (Double(value) * 100).rounded() / 100
    }

    static func drag(_ value: DragGesture.Value, phase: String) -> JSONValue {
        var fields = dragFields(value)
        fields["phase"] = .string(phase)
        return .object(fields)
    }

    static func dragState(_ value: DragGesture.Value, isActive: Bool) -> JSONValue {
        var fields = dragFields(value)
        fields["active"] = .bool(isActive)
        return .object(fields)
    }

    private static func dragFields(_ value: DragGesture.Value) -> [String: JSONValue] {
        [
            "location": point(value.location),
            "start": point(value.startLocation),
            "translation": vector(value.translation),
            "velocity": vector(value.velocity),
            "predictedEnd": point(value.predictedEndLocation),
        ]
    }

    static func hover(_ phase: String, _ location: CGPoint?) -> JSONValue {
        guard let location else { return ["phase": .string(phase)] }
        return ["phase": .string(phase), "location": point(location)]
    }

    static func magnify(_ value: MagnifyGesture.Value, phase: String) -> JSONValue {
        ["phase": .string(phase), "magnification": .number(rounded(value.magnification)), "velocity": .number(rounded(value.velocity))]
    }

    static func rotate(_ value: RotateGesture.Value, phase: String) -> JSONValue {
        [
            "phase": .string(phase), "degrees": .number(rounded(value.rotation.degrees)),
            "velocity": .number(rounded(value.velocity.degrees)),
        ]
    }
}

nonisolated enum GesturePriority: String, Sendable {
    case normal, high, simultaneous
}

nonisolated enum GestureGroup: Sendable {
    case presses, motions
}

nonisolated struct GestureRules: Equatable, Sendable {
    var priority: GesturePriority?
    var holdsBeforeDrag = false

    init(priority: GesturePriority? = nil, holdsBeforeDrag: Bool = false) {
        self.priority = priority
        self.holdsBeforeDrag = holdsBeforeDrag
    }

    init?(_ value: JSONValue) {
        guard case let .object(fields) = value, Set(fields.keys).isSubset(of: ["priority", "sequence"]) else { return nil }
        if let priority = fields["priority"] {
            guard let parsed = priority.string.flatMap(GesturePriority.init(rawValue:)) else { return nil }
            self.priority = parsed
        }
        if let sequence = fields["sequence"] {
            guard sequence == ["longpress", "drag"] else { return nil }
            holdsBeforeDrag = true
        }
    }

    func priority(for group: GestureGroup) -> GesturePriority {
        priority ?? (group == .presses ? .normal : .simultaneous)
    }
}

struct GestureHandlers: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @GestureState private var isDragging = false

    func body(content: Content) -> some View {
        let rules = node.attributes["gesture"].flatMap(GestureRules.init) ?? GestureRules()
        let groups: Array<(group: GestureGroup, gesture: AnyGesture<Void>?)> = [
            (.presses, presses(rules)), (.motions, Self.together(rules.holdsBeforeDrag ? nil : drag(), pinch())),
        ]
        func slot(_ priority: GesturePriority) -> AnyGesture<Void>? {
            var combined: AnyGesture<Void>?
            for (group, gesture) in groups where rules.priority(for: group) == priority {
                combined = Self.together(combined, gesture)
            }
            return combined
        }
        let normal = slot(.normal)
        let high = slot(.high)
        let simultaneous = slot(.simultaneous)
        return
            content
            .gesture(normal ?? Self.idle, including: Gestures.mask(normal != nil))
            .highPriorityGesture(high ?? Self.idle, including: Gestures.mask(high != nil))
            .simultaneousGesture(simultaneous ?? Self.idle, including: Gestures.mask(simultaneous != nil))
            .onChange(of: isDragging) { _, isDragging in
                guard !isDragging, let source = dragSource else { return }
                let signals = runtime.store.signals
                DispatchQueue.main.async { signals.cancel(source.id) }
            }
    }

    private var dragSource: SignalSource? {
        SignalSource.all(in: node.attributes["signals"]).first { $0.kind == .drag }
    }

    private static var idle: AnyGesture<Void> { AnyGesture(TapGesture()) }

    private static func together(_ first: AnyGesture<Void>?, _ second: AnyGesture<Void>?) -> AnyGesture<Void>? {
        guard let first else { return second }
        guard let second else { return first }
        return AnyGesture(first.simultaneously(with: second).map { _ in () })
    }

    private func presses(_ rules: GestureRules) -> AnyGesture<Void>? {
        let id = node.id
        let attributes = node.attributes
        let holds = node.listens(to: "longpress")
        let duration = max(attributes["longpressduration"]?.number ?? 500, 0) / 1000
        let press = LongPressGesture(minimumDuration: duration).onEnded { _ in
            if holds { runtime.dispatch(id, "longpress") }
        }
        let hold: AnyGesture<Void>? =
            if rules.holdsBeforeDrag, holds || node.listens(to: "drag") {
                AnyGesture(press.sequenced(before: drag(minimumDistance: 0)).map { _ in () })
            } else if holds {
                AnyGesture(press.map { _ in () })
            } else {
                nil
            }
        let tap: AnyGesture<Void>? =
            node.listens(to: "tap")
            ? AnyGesture(
                SpatialTapGesture(count: max(attributes["tapcount"]?.integer ?? 1, 1))
                    .onEnded { runtime.dispatch(id, "tap", Gestures.point($0.location)) }
                    .map { _ in () })
            : nil
        guard let hold, let tap else { return hold ?? tap }
        return AnyGesture(hold.exclusively(before: tap).map { _ in () })
    }

    private func drag(minimumDistance: Double = 10) -> AnyGesture<Void>? {
        let source = dragSource
        let listens = node.listens(to: "drag")
        guard listens || source != nil else { return nil }
        let id = node.id
        let signals = runtime.store.signals
        let distance = node.attributes["dragdistance"]?.number ?? source?.distance ?? minimumDistance
        return AnyGesture(
            DragGesture(minimumDistance: max(distance, 0))
                .updating($isDragging) { _, state, _ in state = true }
                .onChanged { value in
                    if let source { signals.update(source.id, Gestures.dragState(value, isActive: true)) }
                    if listens { runtime.dispatch(id, "drag", Gestures.drag(value, phase: "changed")) }
                }
                .onEnded { value in
                    if let source { signals.end(source.id, with: Gestures.dragState(value, isActive: false)) }
                    if listens { runtime.dispatch(id, "drag", Gestures.drag(value, phase: "ended")) }
                }
                .map { _ in () })
    }

    private func pinch() -> AnyGesture<Void>? {
        let magnifies = node.listens(to: "magnify")
        let rotates = node.listens(to: "rotate")
        guard magnifies || rotates else { return nil }
        let id = node.id
        let runtime = runtime
        func send(_ value: SimultaneousGesture<MagnifyGesture, RotateGesture>.Value, _ phase: String) {
            if magnifies, let magnify = value.first {
                runtime.dispatch(id, "magnify", Gestures.magnify(magnify, phase: phase))
            }
            if rotates, let rotate = value.second {
                runtime.dispatch(id, "rotate", Gestures.rotate(rotate, phase: phase))
            }
        }
        return AnyGesture(
            MagnifyGesture().simultaneously(with: RotateGesture())
                .onChanged { send($0, "changed") }
                .onEnded { send($0, "ended") }
                .map { _ in () })
    }
}

enum PointerStyle: Equatable {
    case automatic, highlight, lift, disabled

    init?(_ value: JSONValue?) {
        switch value {
        case .bool(true), .string("automatic"): self = .automatic
        case .bool(false): self = .disabled
        case .string("highlight"): self = .highlight
        case .string("lift"): self = .lift
        default: return nil
        }
    }
}

private struct PointerHover: ViewModifier {
    let style: PointerStyle?

    func body(content: Content) -> some View {
        #if os(iOS) || os(visionOS)
            let effect: HoverEffect =
                switch style {
                case .highlight: .highlight
                case .lift: .lift
                default: .automatic
                }
            content
                .hoverEffect(effect, isEnabled: style != nil && style != .disabled)
                .hoverEffectDisabled(style == .disabled)
        #else
            content
        #endif
    }
}

struct PointerEvents: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var isInside = false

    func body(content: Content) -> some View {
        let id = node.id
        content.modifier(PointerHover(style: PointerStyle(node.attributes["hovereffect"]))).onContinuousHover { phase in
            guard node.listens(to: "hover") else { return }
            switch phase {
            case let .active(location):
                runtime.dispatch(id, "hover", Gestures.hover(isInside ? "move" : "enter", location))
                isInside = true
            case .ended:
                runtime.dispatch(id, "hover", Gestures.hover("exit", nil))
                isInside = false
            }
        }
    }
}
