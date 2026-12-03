import SwiftUI

extension Node {
    func listens(to type: String) -> Bool {
        guard case let .array(types) = attributes["listens"] else { return false }
        return types.contains(.string(type))
    }
}

struct ScrollContentBackground: ViewModifier {
    let value: JSONValue?

    func body(content: Content) -> some View {
        content.ifLet(Bars.visibility(value)) { $0.scrollContentBackground($1) }
    }
}

private func points(_ value: CGFloat) -> Double {
    (Double(value) * 100).rounded() / 100
}

@MainActor
final class EventThrottle {
    let interval: Duration
    private let elapsed: () -> Duration
    private let sleep: @Sendable (Duration) async throws -> Void
    private var sent: Duration?
    private var latest: JSONValue?
    private var trailing: Task<Void, Never>?

    init(interval: Duration, clock: some Clock<Duration> = ContinuousClock()) {
        self.interval = interval
        let origin = clock.now
        elapsed = { origin.duration(to: clock.now) }
        sleep = { try await clock.sleep(for: $0) }
    }

    func send(_ payload: JSONValue, _ dispatch: @escaping @MainActor (JSONValue) -> Void) {
        let now = elapsed()
        if trailing == nil, sent.map({ now - $0 >= interval }) ?? true {
            sent = now
            dispatch(payload)
            return
        }
        latest = payload
        guard trailing == nil else { return }
        let wait = interval - (now - (sent ?? now))
        let sleep = sleep
        trailing = Task { [weak self] in
            try? await sleep(wait)
            guard let self, !Task.isCancelled else { return }
            trailing = nil
            sent = elapsed()
            if let latest {
                self.latest = nil
                dispatch(latest)
            }
        }
    }

    func cancel() {
        trailing?.cancel()
        trailing = nil
        latest = nil
    }
}

struct ScrollOptions: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var throttle = EventThrottle(interval: .milliseconds(1000 / 30))

    func body(content: Content) -> some View {
        AnyView(options(content))
    }

    private func options(_ content: Content) -> any View {
        let attributes = node.attributes
        let id = node.id
        var view: any View = content
        if node.modifiers.contains(.scrollStyled) {
            view = view.scrollIndicators(Self.indicators(attributes["indicators"]))
                .scrollBounceBehavior(Self.bounce(attributes["bounce"]?.string) ?? .automatic)
                .defaultScrollAnchor(UnitPoint(anchor: attributes["anchor"]?.string))
                .scrollDisabled(attributes["scrolldisabled"]?.isTrue ?? false)
            switch attributes["snap"]?.string {
            case "paging": view = view.scrollTargetBehavior(.paging)
            case "view": view = view.scrollTargetBehavior(.viewAligned)
            default: break
            }
        }
        guard node.modifiers.contains(.scrollObserved) else { return view }
        let source = SignalSource.all(in: attributes["signals"]).first { $0.kind == .scroll }
        let signals = runtime.store.signals
        if node.listens(to: "refresh") { view = view.refreshable { await runtime.dispatchAndWait(id, "refresh") } }
        return
            view
            .onScrollGeometryChange(
                for: ScrollPayload?.self,
                of: { [scrolls = node.listens(to: "scroll")] in scrolls ? ScrollPayload($0) : nil },
                action: { _, payload in
                    if let payload { throttle.send(payload.json) { runtime.dispatch(id, "scroll", $0) } }
                }
            )
            .onScrollGeometryChange(
                for: ScrollPayload?.self,
                of: { [hasSource = source != nil] in hasSource ? ScrollPayload($0) : nil },
                action: { _, payload in
                    if let payload, let source { signals.scroll(source.id, payload.fields) }
                }
            )
            .onDisappear { throttle.cancel() }
            .onScrollPhaseChange { _, phase, context in
                if let source { signals.scrollPhase(source.id, isActive: phase != .idle) }
                guard node.listens(to: "scrollphase") else { return }
                var payload: [String: JSONValue] = ["phase": .string(Self.phase(phase))]
                if let velocity = context.velocity {
                    payload["velocity"] = ["x": .number(Gestures.rounded(velocity.dx)), "y": .number(Gestures.rounded(velocity.dy))]
                }
                runtime.dispatch(id, "scrollphase", .object(payload))
            }
    }

    static func phase(_ phase: ScrollPhase) -> String {
        switch phase {
        case .idle: "idle"
        case .tracking: "tracking"
        case .interacting: "interacting"
        case .decelerating: "decelerating"
        case .animating: "animating"
        }
    }

    static func indicators(_ value: JSONValue?) -> ScrollIndicatorVisibility {
        switch value {
        case .bool(false), .string("hidden"), .string("false"): .hidden
        case .string("never"): .never
        case .string("visible"): .visible
        default: .automatic
        }
    }

    static func bounce(_ name: String?) -> ScrollBounceBehavior? {
        switch name {
        case "automatic": .automatic
        case "always": .always
        case "basedOnSize": .basedOnSize
        default: nil
        }
    }
}

struct ScrollVisibility: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let id = node.id
        let threshold = CGFloat(node.attributes["visibilitythreshold"]?.number ?? 0)
        content.onScrollVisibilityChange(threshold: threshold) { visible in
            if node.listens(to: "scrollvisibility") { runtime.dispatch(id, "scrollvisibility", ["visible": .bool(visible)]) }
        }
    }
}

struct ScrollPayload: Equatable {
    let x: Double
    let y: Double
    let width: Double
    let height: Double
    let contentWidth: Double
    let contentHeight: Double

    init(_ geometry: ScrollGeometry) {
        x = points(geometry.contentOffset.x + geometry.contentInsets.leading)
        y = points(geometry.contentOffset.y + geometry.contentInsets.top)
        width = points(geometry.containerSize.width)
        height = points(geometry.containerSize.height)
        contentWidth = points(geometry.contentSize.width)
        contentHeight = points(geometry.contentSize.height)
    }

    var json: JSONValue { .object(fields) }

    var fields: [String: JSONValue] {
        [
            "x": .number(x), "y": .number(y), "width": .number(width), "height": .number(height),
            "contentWidth": .number(contentWidth), "contentHeight": .number(contentHeight),
        ]
    }
}

struct Resizing: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let id = node.id
        let isMeasured = node.listens(to: "resize")
        let watchesRegions = node.listens(to: "reservedregionschange")
        content.onGeometryChange(
            for: CGSize?.self,
            of: { isMeasured ? $0.size : nil },
            action: { size in
                guard let size else { return }
                runtime.dispatch(id, "resize", ["width": .number(points(size.width)), "height": .number(points(size.height))])
            }
        )
        .onGeometryChange(
            for: Array<ReservedArea>?.self,
            of: { watchesRegions ? ReservedArea.read($0) : nil },
            action: { areas in
                guard let areas else { return }
                runtime.dispatch(id, "reservedregionschange", ReservedArea.json(areas))
            }
        )
    }
}

struct ScrollIDBinding: ViewModifier {
    let node: Node
    let anchor: UnitPoint
    @Environment(SvelteRuntime.self) private var runtime
    @State private var position: Int?

    static func tracks(_ node: Node) -> Bool {
        node.attributes["scrollid"] != nil || node.listens(to: "scrollidchange")
    }

    static func tagged(in node: Node) -> Array<Node> {
        var found: Array<Node> = []
        for child in node.renderedChildren where child.kind == .element {
            if child.attributes["tag"] != nil { found.append(child) }
            found.append(contentsOf: tagged(in: child))
        }
        return found
    }

    func body(content: Content) -> some View {
        if Self.tracks(node) {
            content
                .scrollPosition(id: $position, anchor: anchor)
                .onChange(of: node.attributes["scrollid"], initial: true) { _, wanted in
                    guard let wanted, wanted != .null,
                        let id = Self.tagged(in: node).first(where: { $0.attributes["tag"] == wanted })?.id, id != position
                    else { return }
                    position = id
                }
                .onChange(of: position) { _, id in
                    let tag = id.flatMap { id in Self.tagged(in: node).first { $0.id == id } }?.attributes["tag"] ?? .null
                    guard tag != node.attributes["scrollid"] ?? .null else { return }
                    runtime.edit(node, "scrollid", to: tag, event: "scrollidchange")
                }
        } else {
            content
        }
    }
}
