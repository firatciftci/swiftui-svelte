import SwiftUI

struct FocusRequest: Equatable {
    var isFocused = false
    var serial = 0
}

struct ScrollRequest: Equatable {
    let target: Int
    let anchor: UnitPoint?
    let isAnimated: Bool
    let serial: Int
}

struct ScrollOffsetRequest: Equatable {
    let container: Int
    let x: Double?
    let y: Double?
    let isAnimated: Bool
    let serial: Int
}

extension UnitPoint {
    init?(anchor name: String?) {
        switch name {
        case "top": self = .top
        case "center": self = .center
        case "bottom": self = .bottom
        case "leading": self = .leading
        case "trailing": self = .trailing
        case "topLeading": self = .topLeading
        case "topTrailing": self = .topTrailing
        case "bottomLeading": self = .bottomLeading
        case "bottomTrailing": self = .bottomTrailing
        default: return nil
        }
    }
}

struct Focusable: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.focusScope) private var scope
    @FocusState private var isFocused: Bool
    @FocusState private var unscoped: JSONValue?

    func body(content: Content) -> some View {
        AnyView(scoped(content.focused($isFocused)))
            .onChange(of: node.focusRequest) { _, request in
                isFocused = request.isFocused
            }
            .onChange(of: node.attributes["focused"], initial: true) { _, value in
                guard case let .bool(focused) = value, focused != isFocused else { return }
                DispatchQueue.main.async { isFocused = focused }
            }
            .onChange(of: isFocused) { _, focused in
                node.isFocused = focused
                runtime.dispatch(node.id, focused ? "focus" : "blur")
            }
    }

    private func scoped(_ content: some View) -> any View {
        var view: any View = content
        if node.modifiers.contains(.focusIdentified) {
            let id = node.attributes["focusid"]
            view = view.focused(id == nil ? $unscoped : scope ?? $unscoped, equals: id ?? .null)
        }
        if node.modifiers.contains(.doneLabeled) {
            view = view.applying(KeyboardDone(label: isFocused ? node.attributes["donelabel"]?.string : nil) { isFocused = false })
        }
        return view
    }
}

private struct KeyboardDone: ViewModifier {
    let label: String?
    let done: () -> Void

    func body(content: Content) -> some View {
        #if os(iOS)
            content.toolbar {
                if let label {
                    ToolbarItemGroup(placement: .keyboard) {
                        Spacer()
                        Button(label, action: done)
                    }
                }
            }
        #else
            content
        #endif
    }
}

struct Measured: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        content.background {
            if node.isMeasured {
                Color.clear.onGeometryChange(
                    for: CGRect.self,
                    of: { $0.frame(in: .global) },
                    action: { runtime.measured(node, frame: $0) }
                )
            }
        }
    }
}

struct Scrollable: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var position = ScrollPosition()
    @State private var isPositioned = false

    func body(content: Content) -> some View {
        ScrollViewReader { proxy in
            content
                .modifier(PositionTracking(isOn: isPositioned, position: $position))
                .onChange(of: runtime.scrollRequest) { _, request in
                    guard let request else { return }
                    DispatchQueue.main.async {
                        if request.isAnimated {
                            withAnimation { proxy.scrollTo(request.target, anchor: request.anchor) }
                        } else {
                            proxy.scrollTo(request.target, anchor: request.anchor)
                        }
                    }
                }
                .onChange(of: runtime.scrollOffsetRequest) { _, request in
                    guard let request, request.container == node.id else { return }
                    isPositioned = true
                    DispatchQueue.main.async {
                        if request.isAnimated {
                            withAnimation { scroll(to: request) }
                        } else {
                            scroll(to: request)
                        }
                    }
                }
        }
    }

    private func scroll(to request: ScrollOffsetRequest) {
        if let x = request.x { position.scrollTo(x: CGFloat(x)) }
        if let y = request.y { position.scrollTo(y: CGFloat(y)) }
    }
}

private struct PositionTracking: ViewModifier {
    let isOn: Bool
    let position: Binding<ScrollPosition>

    func body(content: Content) -> some View {
        if isOn {
            content.scrollPosition(position)
        } else {
            content
        }
    }
}

struct Layers: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let layers = node.children.filter { $0.isPositioned && !$0.isRemoved && node.layers($0) }
        let behind = layers.filter { $0.paintOrder < 0 }
        let front = layers.filter { $0.paintOrder >= 0 }
        content
            .transformAnchorPreference(key: NativeAnchors.self, value: .bounds) { anchors, anchor in
                if let name = node.attributes["anchorname"]?.string { anchors[name] = anchor }
            }
            .background { LayerStack(node: node, layers: behind.filter { $0.attributes["positionanchor"] == nil }) }
            .gated(behind.contains { $0.attributes["positionanchor"] != nil }) { view in
                view.backgroundPreferenceValue(NativeAnchors.self) { AnchoredLayers(node: node, layers: behind, anchors: $0) }
            }
            .overlay { LayerStack(node: node, layers: front.filter { $0.attributes["positionanchor"] == nil }) }
            .gated(front.contains { $0.attributes["positionanchor"] != nil }) { view in
                view.overlayPreferenceValue(NativeAnchors.self) { AnchoredLayers(node: node, layers: front, anchors: $0) }
            }
    }
}

private struct LayerStack: View {
    let node: Node
    let layers: Array<Node>

    var body: some View {
        if !layers.isEmpty { BoxElement(node: node, isNested: true, layers: layers) }
    }
}

private struct AnchoredLayers: View {
    let node: Node
    let layers: Array<Node>
    let anchors: [String: Anchor<CGRect>]

    var body: some View {
        GeometryReader { proxy in
            ForEach(layers.filter { $0.attributes["positionanchor"] != nil }) { layer in
                if let name = layer.attributes["positionanchor"]?.string, let anchor = anchors[name] {
                    let rect = proxy[anchor]
                    BoxElement(node: node, isNested: true, layers: [layer])
                        .frame(width: rect.width, height: rect.height)
                        .offset(x: rect.minX, y: rect.minY)
                }
            }
        }
    }
}
