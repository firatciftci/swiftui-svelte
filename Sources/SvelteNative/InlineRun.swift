import SwiftUI

nonisolated struct BoxRunKey: LayoutValueKey {
    static let defaultValue: Array<Node>? = nil
}

struct InlineRun: View {
    let nodes: Array<Node>
    @Environment(\.textBase) private var base
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(SvelteRuntime.self) private var runtime: SvelteRuntime?

    var body: some View {
        let spans = Styles.interactiveSpans(nodes)
        text
            .gated(!spans.isEmpty) { $0.modifier(SpanEvents(spans: spans)) }
            .modifier(MinContentWords(nodes: nodes))
            .modifier(BoxItem(node: nodes[0]))
            .environment(
                \.openURL,
                OpenURLAction { url in
                    guard let id = Links.node(in: url), let runtime else { return .systemAction }
                    runtime.dispatch(id, "click")
                    return .handled
                })
    }

    private var text: Text {
        if nodes.allSatisfy({ $0.kind == .text }) {
            return Text(Whitespace.normal.collapsed(nodes.map(\.text).joined()))
        }
        return Styles.spanText(Styles.flow(nodes, Span(root: [:], base: base, dynamicTypeSize: dynamicTypeSize), whitespace: .normal))
    }

    static func pieces(of box: Node, isRemoved: (Node) -> Bool) -> Array<Markup.Piece> {
        let isFlow = BoxStyle.isBlock(BoxStyle.of(box))
        var pieces: Array<Markup.Piece> = []
        var run: Array<Node> = []
        func flush() {
            if run.contains(where: { $0.kind == .element || !$0.isBlank }) { pieces.append(.inline(run)) }
            run = []
        }
        for child in box.children {
            switch child.kind {
            case .text:
                run.append(child)
            case .element where !box.renders(child, isRemoved: isRemoved):
                continue
            case .element where isFlow && isText(child):
                run.append(child)
            case .element:
                flush()
                pieces.append(.block(child))
            case .fragment:
                continue
            }
        }
        flush()
        return pieces
    }

    private static func isText(_ node: Node) -> Bool {
        switch node.kind {
        case .text: true
        case .element: Markup.inline.contains(node.name) && BoxStyle.declared(node).isEmpty && node.children.allSatisfy(isText)
        case .fragment: false
        }
    }
}
