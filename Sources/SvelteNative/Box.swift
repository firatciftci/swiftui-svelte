import SvelteNativeLayout
import SwiftUI

nonisolated struct BoxItemKey: LayoutValueKey {
    static let defaultValue: Node? = nil
}

struct BoxElement: View {
    let node: Node
    let isNested: Bool
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight
    @Environment(\.displayScale) private var displayScale
    @Environment(\.locale) private var locale
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.font) private var font
    @Environment(\.textBase) private var textBase
    @Environment(\.textCase) private var textCase
    @Environment(\.controlSize) private var controlSize
    @Environment(\.imageScale) private var imageScale
    @Environment(\.collapsesBoxMargins) private var collapsesBoxMargins
    @Environment(\.queryContainers) private var containers
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let environment = BoxEnvironment(
            dynamicTypeSize: dynamicTypeSize, legibilityWeight: legibilityWeight, displayScale: displayScale, locale: locale,
            layoutDirection: layoutDirection, font: font, textBase: textBase, textCase: textCase, controlSize: controlSize,
            imageScale: imageScale, collapsesMargins: isNested && collapsesBoxMargins
        )
        let name = node.attributes["container"]?.string
        let own = name.map { _ in node.queryContainer }
        let scope = QueryScope(containers: containers, own: own, ownName: name ?? "")
        let outcomes = containers.outcomes(of: [node]) + scope.inner.outcomes(of: node.children)
        laidOut(environment: environment, scope: scope, outcomes: outcomes)
            .environment(\.queryContainers, scope.inner)
            .ifLet(own) { view, own in
                view.onGeometryChange(
                    for: BoxPlacement.self, of: { BoxPlacement(width: MainActor.assumeIsolated { own.placedWidth }, size: $0.size) },
                    action: { settle(own, at: $0) })
            }
    }

    @ViewBuilder private func laidOut(environment: BoxEnvironment, scope: QueryScope, outcomes: Array<Bool?>) -> some View {
        let axes = BoxScroll.axes(of: node)
        if axes.isEmpty {
            let layout = BoxLayout(
                node: node, style: BoxStyle.source(of: node), environment: environment, isNested: isNested, scope: scope, outcomes: outcomes
            )
            layout { Children(node: node) }
        } else {
            ScrollBox(node: node, axes: axes, environment: environment, isNested: isNested, scope: scope, outcomes: outcomes)
        }
    }

    private func settle(_ own: QueryContainer, at placement: BoxPlacement) {
        own.settledWidth = placement.width
        guard !node.listens(to: "resize") else { return }
        runtime.dispatch(node.id, "resize", ["width": .number(placement.size.width), "height": .number(placement.size.height)])
    }

    static let names: Set<String> = ["div", "section", "header", "footer", "nav", "main", "article", "aside"]

    static func isBox(_ node: Node) -> Bool {
        guard node.kind == .element else { return false }
        if names.contains(node.name) { return true }
        guard ["vstack", "hstack"].contains(node.name) else { return false }
        let style = BoxStyle.declared(node)
        return style.count > 1 && style[0] == 1 && [1, 2].contains(style[1])
    }
}

private struct ScrollBox: View {
    let node: Node
    let axes: Axis.Set
    let environment: BoxEnvironment
    let isNested: Bool
    let scope: QueryScope
    let outcomes: Array<Bool?>

    var body: some View {
        let sources = BoxScroll.sources(of: node)
        let frame = BoxLayout(
            node: node, style: sources.frame, environment: environment, isNested: isNested, scope: QueryScope(containers: scope.containers),
            outcomes: outcomes, part: .frame(fills: BoxScroll.fills(axes, sources.frame.base)))
        let content = BoxLayout(
            node: node, style: sources.content, environment: environment.uncollapsed, isNested: true, scope: scope, outcomes: outcomes,
            part: .content)
        let isTargeted = node.attributes["snap"]?.string == "view" || ScrollIDBinding.tracks(node)
        let wrapsStack = BoxScroll.wrapsStack(node)
        frame {
            ScrollView(axes) {
                content { Children(node: node).gated(isTargeted && wrapsStack) { $0.scrollTargetLayout() } }
                    .gated(isTargeted && !wrapsStack) { $0.scrollTargetLayout() }
            }
            .modifier(ScrollIDBinding(node: node, anchor: axes == .horizontal ? .leading : .top))
            .modifier(Scrollable(node: node))
            .gated(node.modifiers.contains(.scrollStyled) || node.modifiers.contains(.scrollObserved)) {
                $0.modifier(ScrollOptions(node: node))
            }
            .padding(BoxScroll.border(of: node))
            .layoutValue(key: BoxScrollerKey.self, value: true)
        }
    }
}

nonisolated struct BoxScrollerKey: LayoutValueKey {
    static let defaultValue = false
}

enum BoxScroll {
    private static let contentTags: Set<Double> = [1, 6, 7, 8, 9, 10, 12, 29, 30, 31, 32, 41, 42]
    private static let borderTags: ClosedRange<Double> = 33...36
    private static let tailTag: Double = 43

    static func axes(of node: Node) -> Axis.Set {
        guard node.kind == .element, BoxElement.names.contains(node.name) else { return [] }
        var axes: Axis.Set = []
        for segment in segments(of: BoxStyle.declared(node)) where segment.count == 2 && segment.last == 3 {
            if segment.first == 4 { axes.insert(.horizontal) }
            if segment.first == 5 { axes.insert(.vertical) }
        }
        return axes
    }

    static func wrapsStack(_ node: Node) -> Bool {
        let children = node.renderedChildren
        guard children.count == 1, let child = children.first else { return false }
        return child.kind == .element && !BoxElement.isBox(child)
    }

    static func sources(of node: Node) -> (frame: BoxSource, content: BoxSource) {
        let parts = [BoxStyle.declared(node), BoxStyle.attributed(node.attributes)].map(split)
        let queries = BoxQuery.all(of: node).map { ($0, split($0.style)) }
        return (
            BoxSource(
                base: parts.flatMap(\.frame), queries: queries.map { BoxQuery(conditions: $0.0.conditions, style: $0.1.frame) }),
            BoxSource(
                base: parts.flatMap(\.content), queries: queries.map { BoxQuery(conditions: $0.0.conditions, style: $0.1.content) })
        )
    }

    static func fills(_ axes: Axis.Set, _ frame: Array<Double>) -> Axis.Set {
        guard axes.contains(.vertical) else { return [] }
        let isSized = segments(of: frame).contains { [20, 24].contains($0.first) && $0.count == 3 && $0.dropFirst().first != 0 }
        return isSized ? [] : .vertical
    }

    static func border(of node: Node) -> EdgeInsets {
        var edges: [Double: CGFloat] = [:]
        for segment in segments(of: BoxStyle.declared(node)) {
            guard let tag = segment.first, borderTags.contains(tag), segment.count == 3, segment.dropFirst().first == 1 else { continue }
            edges[tag] = CGFloat(segment.last ?? 0)
        }
        return EdgeInsets(top: edges[33] ?? 0, leading: edges[34] ?? 0, bottom: edges[35] ?? 0, trailing: edges[36] ?? 0)
    }

    private static func split(_ style: Array<Double>) -> (frame: Array<Double>, content: Array<Double>) {
        var frame: Array<Double> = []
        var content: Array<Double> = []
        for segment in segments(of: style) {
            guard let tag = segment.first else { continue }
            if tag >= tailTag || contentTags.contains(tag) {
                content += segment
            } else if !borderTags.contains(tag) {
                frame += segment
            }
        }
        return (frame, content)
    }

    private static func segments(of style: Array<Double>) -> Array<ArraySlice<Double>> {
        var segments: Array<ArraySlice<Double>> = []
        var index = 0
        while index < style.count {
            let tag = style[index]
            guard tag < tailTag else {
                segments.append(style[index...])
                break
            }
            let end = min(index + (tag == 16 || tag >= 19 ? 3 : 2), style.count)
            segments.append(style[index..<end])
            index = end
        }
        return segments
    }
}

nonisolated enum BoxPart: Equatable {
    case whole
    case frame(fills: Axis.Set)
    case content
}

nonisolated struct BoxPlacement: Equatable {
    let width: CGFloat?
    let size: CGSize
}

nonisolated struct BoxEnvironment: Equatable, Sendable {
    let dynamicTypeSize: DynamicTypeSize
    let legibilityWeight: LegibilityWeight?
    let displayScale: CGFloat
    let locale: Locale
    let layoutDirection: LayoutDirection
    let font: Font?
    let textBase: TextBase
    let textCase: Text.Case?
    let controlSize: ControlSize
    let imageScale: Image.Scale
    var collapsesMargins: Bool

    var uncollapsed: Self {
        var environment = self
        environment.collapsesMargins = false
        return environment
    }
}

extension EnvironmentValues {
    @Entry var collapsesBoxMargins = false
}

enum BoxStyle {
    static let inline: Set<String> = [
        "span", "a", "button", "img", "input", "select", "textarea", "label", "strong", "em", "code",
        "small", "time", "output", "sn-icon", "iframe", "progress", "meter", "svg", "canvas",
    ]
    private static let fitContent: Array<Double> = [19, 5, 0]

    static func of(_ node: Node) -> Array<Double> {
        guard node.kind == .element else { return [] }
        let style = declared(node) + attributed(node.attributes)
        return inline.contains(node.name) ? fitContent + style : style
    }

    static func source(of node: Node) -> BoxSource {
        BoxSource(base: of(node), queries: BoxQuery.all(of: node))
    }

    static func attributed(_ attributes: [String: JSONValue]) -> Array<Double> {
        var style: Array<Double> = []
        switch attributes["boxsizing"]?.string {
        case "border-box": style += [3, 0]
        case "content-box": style += [3, 1]
        default: break
        }
        for (name, tag) in [("width", 19.0), ("height", 20), ("minwidth", 21), ("minheight", 22), ("maxwidth", 23), ("maxheight", 24)] {
            switch attributes[name] {
            case let .number(points): style += [tag, 1, points]
            case .string("infinity") where tag < 21: style += [tag, 2, 1]
            default: break
            }
        }
        guard let margin = Edges(attributes["margin"]) else { return style }
        for (edge, tag) in [(margin.top, 25.0), (margin.leading, 26), (margin.bottom, 27), (margin.trailing, 28)] {
            switch edge {
            case let .number(points): style += [tag, 1, points]
            case .string("auto"): style += [tag, 0, 0]
            default: break
            }
        }
        return style
    }

    static func isBlock(_ style: Array<Double>) -> Bool {
        !(style.count > 1 && style[0] == 1 && style[1] != 0)
    }

    static func declared(_ node: Node) -> Array<Double> {
        guard case let .array(values) = node.attributes["boxstyle"] else { return [] }
        return values.compactMap(\.number)
    }
}

struct BoxLayout: Layout {
    let node: Node
    let style: BoxSource
    let environment: BoxEnvironment
    let isNested: Bool
    var scope = QueryScope()
    var outcomes: Array<Bool?> = []
    var part = BoxPart.whole

    func makeCache(subviews: Subviews) -> BoxEngine {
        let engine = BoxEngine()
        engine.sync(style: style, environment: environment, scope: scope, subviews: subviews)
        return engine
    }

    func updateCache(_ cache: inout BoxEngine, subviews: Subviews) {
        cache.sync(style: style, environment: environment, scope: scope, subviews: subviews)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout BoxEngine) -> CGSize {
        let fills: Axis.Set = if case let .frame(fills) = part { fills } else { [] }
        let size = cache.size(for: proposal, isNested: isNested, fills: fills, subviews: subviews)
        if proposal.height == nil, part != .content {
            MainActor.assumeIsolated {
                node.boxMargins = [size.top_positive, size.top_negative, size.bottom_positive, size.bottom_negative]
            }
        }
        return CGSize(width: CGFloat(size.width), height: CGFloat(size.height))
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache: inout BoxEngine) {
        guard case .frame = part else {
            cache.place(in: bounds, subviews: subviews)
            return
        }
        subviews.first?.place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(bounds.size))
    }

    func explicitAlignment(
        of guide: VerticalAlignment, in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache: inout BoxEngine
    ) -> CGFloat? {
        guard guide == .firstTextBaseline || guide == .lastTextBaseline else { return nil }
        return cache.baseline(in: bounds.size, subviews: subviews).map { bounds.minY + $0 }
    }
}

nonisolated final class BoxEngine {
    private let tree = sn_layout_tree_new()
    private let root: UInt32
    private var leaves: Array<UInt32> = []
    private var slots: [Key: Slot] = [:]
    private var source: BoxSource?
    private var style: Array<Double>?
    private var environment: BoxEnvironment?
    private var scope = QueryScope()
    private var isQueried = false
    private var placed: CGSize?

    private struct Key: Hashable {
        let id: Int?
        let occurrence: Int
    }

    private struct Slot {
        let leaf: UInt32
        var source = BoxSource()
        var style: Array<Double> = []
        var revision = -1
        var contentRevision = -1
    }

    init() {
        root = sn_layout_node_new(tree)
        sn_layout_node_set_tag(tree, root, -1)
    }

    deinit {
        sn_layout_tree_free(tree)
    }

    func sync(style source: BoxSource, environment: BoxEnvironment, scope: QueryScope, subviews: LayoutSubviews) {
        var isChanged = false
        self.scope = scope
        self.source = source
        isQueried = !source.queries.isEmpty
        let style = MainActor.assumeIsolated { source.resolved(in: scope.containers) }
        if style != self.style {
            self.style = style
            Self.apply(style, to: root, in: tree)
            isChanged = true
        }
        let isRemeasured = environment != self.environment
        self.environment = environment
        let items = MainActor.assumeIsolated {
            subviews.map { subview in
                if let run = subview[BoxRunKey.self] {
                    return (
                        id: run.first?.id, source: BoxSource(), revision: run.map(\.layoutRevision).max() ?? 0,
                        contentRevision: run.first?.contentRevision ?? 0, isScroller: false
                    )
                }
                let node = subview[BoxItemKey.self]
                return (
                    id: node?.id, source: node.map(BoxStyle.source) ?? BoxSource(), revision: node?.layoutRevision ?? 0,
                    contentRevision: node?.contentRevision ?? 0, isScroller: subview[BoxScrollerKey.self]
                )
            }
        }
        let inner = scope.inner
        var previous = slots
        var occurrences: [Int?: Int] = [:]
        var order: Array<UInt32> = []
        order.reserveCapacity(items.count)
        slots.removeAll(keepingCapacity: true)
        for (index, item) in items.enumerated() {
            let occurrence = occurrences[item.id, default: 0]
            occurrences[item.id] = occurrence + 1
            let key = Key(id: item.id, occurrence: occurrence)
            var slot = previous.removeValue(forKey: key) ?? Slot(leaf: sn_layout_node_new(tree))
            sn_layout_node_set_tag(tree, slot.leaf, Int64(index))
            slot.source = item.source
            if !item.source.queries.isEmpty { isQueried = true }
            let style = MainActor.assumeIsolated { item.source.resolved(in: inner) }
            if style != slot.style {
                slot.style = style
                Self.apply(style, to: slot.leaf, in: tree)
                isChanged = true
            }
            if isRemeasured || item.isScroller || item.revision != slot.revision || item.contentRevision != slot.contentRevision {
                slot.revision = item.revision
                slot.contentRevision = item.contentRevision
                sn_layout_node_mark_dirty(tree, slot.leaf)
                isChanged = true
            }
            slots[key] = slot
            order.append(slot.leaf)
        }
        for slot in previous.values {
            sn_layout_node_free(tree, slot.leaf)
        }
        if order != leaves {
            leaves = order
            leaves.withUnsafeBufferPointer { sn_layout_node_set_children(tree, root, $0.baseAddress, $0.count) }
            isChanged = true
        }
        if isChanged { placed = nil }
    }

    func size(for proposal: ProposedViewSize, isNested: Bool, fills: SwiftUI.Axis.Set, subviews: LayoutSubviews) -> SNSize {
        let width = Self.axis(proposal.width, isNested: isNested || fills.contains(.horizontal))
        let height = Self.axis(proposal.height, isNested: isNested || fills.contains(.vertical))
        let flags = isNested ? 0 : UInt32(SNLayoutStretches)
        return compute(width, height, flags: flags, subviews: subviews)
    }

    func place(in bounds: CGRect, subviews: LayoutSubviews) {
        let width = Self.Axis(known: Float(bounds.width))
        let height = Self.Axis(known: Float(bounds.height))
        let flags = UInt32(SNLayoutPerform)
        let resolved = resolve(width, height, flags: flags)
        if placed != bounds.size {
            _ = run(resolved, height, flags: flags, subviews: subviews)
            placed = bounds.size
        }
        if let own = scope.own { MainActor.assumeIsolated { own.placedWidth = own.width } }
        for (index, subview) in subviews.enumerated() {
            let frame = sn_layout_node_frame(tree, leaves[index])
            subview.place(
                at: CGPoint(x: bounds.minX + CGFloat(frame.x), y: bounds.minY + CGFloat(frame.y)),
                anchor: .topLeading,
                proposal: ProposedViewSize(width: CGFloat(frame.width), height: CGFloat(frame.height))
            )
        }
    }

    func baseline(in size: CGSize, subviews: LayoutSubviews) -> CGFloat? {
        let width = Self.Axis(known: Float(size.width))
        let height = Self.Axis(known: Float(size.height))
        let baseline = compute(width, height, flags: UInt32(SNLayoutBaselines), subviews: subviews).baseline
        return baseline.isFinite ? CGFloat(baseline) : nil
    }

    private struct Axis {
        var known = Float.nan
        var available = Float.nan
        var parent = Float.nan

        init(known: Float) {
            self.known = known
            available = known
            parent = known
        }

        init(available: Float, parent: Float = .nan) {
            self.available = available
            self.parent = parent
        }

        init(known: Float, parent: Float) {
            self.known = known
            available = known
            self.parent = parent
        }
    }

    private static func axis(_ proposal: CGFloat?, isNested: Bool) -> Axis {
        guard let proposal, proposal.isFinite else { return Axis(available: .nan) }
        if proposal <= 0 { return Axis(available: -1) }
        return isNested ? Axis(known: Float(proposal)) : Axis(available: Float(proposal), parent: Float(proposal))
    }

    private func compute(_ width: Axis, _ height: Axis, flags: UInt32, subviews: LayoutSubviews) -> SNSize {
        run(resolve(width, height, flags: flags), height, flags: flags, subviews: subviews)
    }

    private func resolve(_ width: Axis, _ height: Axis, flags: UInt32) -> Axis {
        guard isQueried || scope.own != nil else { return width }
        let containers = scope.containers
        if let source {
            let style = MainActor.assumeIsolated { source.resolved(in: containers) }
            if style != self.style {
                self.style = style
                Self.apply(style, to: root, in: tree)
                placed = nil
            }
        }
        guard let own = scope.own else {
            resolveLeaves(in: scope.containers)
            return width
        }
        let inline = sn_layout_contain(tree, root, width.known, width.available, width.parent, height.parent, flags)
        let contentWidth = CGFloat(max(inline.size - inline.insets, 0))
        let isResized = MainActor.assumeIsolated {
            defer { own.width = contentWidth }
            return own.width != contentWidth
        }
        if isResized {
            for leaf in leaves { sn_layout_node_mark_dirty(tree, leaf) }
            placed = nil
        }
        resolveLeaves(in: scope.inner)
        return Axis(known: inline.size, parent: width.parent)
    }

    private func resolveLeaves(in containers: QueryContainers) {
        for (key, slot) in slots where !slot.source.queries.isEmpty {
            let source = slot.source
            let style = MainActor.assumeIsolated { source.resolved(in: containers) }
            guard style != slot.style else { continue }
            slots[key]?.style = style
            Self.apply(style, to: slot.leaf, in: tree)
            placed = nil
        }
    }

    private func run(_ width: Axis, _ height: Axis, flags: UInt32, subviews: LayoutSubviews) -> SNSize {
        var probing = Probing(subviews: subviews)
        return withUnsafeMutablePointer(to: &probing) { context in
            sn_layout_compute(
                tree, root, width.known, height.known, width.available, height.available, width.parent, height.parent,
                environment?.collapsesMargins == true ? flags | UInt32(SNLayoutCollapsesMargins) : flags, Probing.probe, context
            )
        }
    }

    private static func apply(_ style: Array<Double>, to node: UInt32, in tree: OpaquePointer?) {
        style.withUnsafeBufferPointer { sn_layout_node_set_style(tree, node, $0.baseAddress, $0.count) }
    }
}

nonisolated private struct Probing {
    let subviews: LayoutSubviews

    static let probe: SNProbe = { context, tag, width, height, wantsBaseline in
        guard let context else { return sized(0, 0, baseline: .nan, margins: []) }
        let subviews = context.assumingMemoryBound(to: Self.self).pointee.subviews
        return MainActor.assumeIsolated {
            let subview = subviews[Int(tag)]
            #if DEBUG
                subview[BoxItemKey.self]?.measurements += 1
            #endif
            let proposal = ProposedViewSize(width: dimension(width), height: dimension(height))
            guard wantsBaseline else {
                let size = subview.sizeThatFits(proposal)
                return sized(size.width, size.height, baseline: .nan, margins: subview[BoxItemKey.self]?.boxMargins ?? [])
            }
            let dimensions = subview.dimensions(in: proposal)
            return sized(
                dimensions.width, dimensions.height, baseline: Float(dimensions[VerticalAlignment.firstTextBaseline]),
                margins: subview[BoxItemKey.self]?.boxMargins ?? []
            )
        }
    }

    private static func sized(_ width: CGFloat, _ height: CGFloat, baseline: Float, margins: Array<Float>) -> SNSize {
        let margins = margins.count == 4 ? margins : [0, 0, 0, 0]
        return SNSize(
            width: Float(width), height: Float(height), baseline: baseline, top_positive: margins[0], top_negative: margins[1],
            bottom_positive: margins[2], bottom_negative: margins[3]
        )
    }

    private static func dimension(_ value: Float) -> CGFloat? {
        value.isNaN ? nil : CGFloat(value)
    }
}

struct BoxFill: Layout {
    let node: Node
    let alignment: HorizontalAlignment

    func updateCache(_: inout Void, subviews _: Subviews) {
        MainActor.assumeIsolated { node.contentRevision += 1 }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout Void) -> CGSize {
        guard let content = subviews.first else { return .zero }
        if let width = proposal.width, let height = proposal.height, width.isFinite, height.isFinite {
            return CGSize(width: width, height: height)
        }
        return content.sizeThatFits(proposal)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout Void) {
        guard let content = subviews.first else { return }
        let proposal = ProposedViewSize(bounds.size)
        let width = alignment == .leading ? bounds.width : content.sizeThatFits(proposal).width
        let factor: CGFloat = alignment == .center ? 0.5 : alignment == .trailing ? 1 : 0
        content.place(
            at: CGPoint(x: bounds.minX + (bounds.width - width) * factor, y: bounds.minY), anchor: .topLeading, proposal: proposal)
    }
}

struct MinContent: Layout {
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout Void) -> CGSize {
        guard let content = subviews.first else { return .zero }
        guard proposal.width == 0, subviews.count > 1 else { return content.sizeThatFits(proposal) }
        let width = subviews[1].sizeThatFits(.unspecified).width
        return CGSize(width: width, height: content.sizeThatFits(ProposedViewSize(width: width, height: proposal.height)).height)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout Void) {
        for subview in subviews {
            subview.place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(bounds.size))
        }
    }
}

struct BoxItem: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let fill = BoxFill(node: node, alignment: Self.alignment(node.attributes["alignment"]?.string))
        fill { content }
    }

    private static func alignment(_ name: String?) -> HorizontalAlignment {
        switch name {
        case "center": .center
        case "trailing": .trailing
        default: .leading
        }
    }
}

struct MinContentWords: ViewModifier {
    let nodes: Array<Node>

    init(node: Node) {
        nodes = [node]
    }

    init(nodes: Array<Node>) {
        self.nodes = nodes
    }

    func body(content: Content) -> some View {
        let words = nodes.map(Self.words(of:)).filter { !$0.isEmpty }.joined(separator: "\n")
        if words.isEmpty {
            content
        } else {
            MinContent {
                content
                Text(verbatim: words).fixedSize().hidden()
            }
        }
    }

    static let textual = Markup.inline.union(["p", "h1", "h2", "h3", "h4", "h5", "h6"])

    static func words(of node: Node) -> String {
        guard node.kind == .text || textual.contains(node.name) else { return "" }
        var text = ""
        collect(node, into: &text)
        return text.split(whereSeparator: \.isWhitespace).joined(separator: "\n")
    }

    private static func collect(_ node: Node, into text: inout String) {
        if node.kind == .text {
            text += " " + node.text
            return
        }
        for child in node.children { collect(child, into: &text) }
    }
}
