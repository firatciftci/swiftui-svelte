import SwiftUI

nonisolated enum CSSEngine {
    static func layout<Children: CSSChildren>(
        _ container: CSSContainer, _ children: Children, proposal: ProposedViewSize
    ) -> CSSLayoutResult {
        container.isGrid
            ? CSSGrid.layout(container, children, proposal: proposal)
            : CSSFlex.layout(container, children, proposal: proposal)
    }
}

struct CSSLayout: Layout {
    let container: CSSContainer
    let fills: Bool

    func sizeThatFits(proposal: ProposedViewSize, subviews: Layout.Subviews, cache _: inout ()) -> CGSize {
        let content = CSSEngine.layout(container, subviews, proposal: proposal).content
        return CGSize(
            width: fills ? proposal.width ?? content.width : min(content.width, proposal.width ?? content.width),
            height: fills ? proposal.height ?? content.height : min(content.height, proposal.height ?? content.height))
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Layout.Subviews, cache _: inout ()) {
        let frames = CSSEngine.layout(container, subviews, proposal: ProposedViewSize(bounds.size)).frames
        for index in subviews.indices {
            let frame = frames[index]
            subviews[index].place(
                at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY), anchor: .topLeading,
                proposal: ProposedViewSize(frame.size))
        }
    }
}

nonisolated enum CSSPlacement: Hashable {
    case stretch(Axis)
}

extension CSSPlacement {
    static func of(_ child: Node, in parent: Node) -> CSSPlacement? {
        guard parent.attributes["css"]?.isTrue == true else { return nil }
        let cross: Axis = CSSStack.isColumn(parent) ? .horizontal : .vertical
        let align = CSSAlignment(child.attributes["selfalign"]?.string) ?? CSSAlignment(parent.attributes["alignment"]?.string) ?? .stretch
        let sizeName = cross == .horizontal ? "width" : "height"
        guard align == .stretch, child.attributes[sizeName] == nil else { return nil }
        return .stretch(cross)
    }
}

struct StretchFrame: ViewModifier {
    let axis: Axis

    @ViewBuilder
    func body(content: Content) -> some View {
        if axis == .horizontal {
            content.frame(maxWidth: .infinity, alignment: .leading)
        } else {
            content.frame(maxHeight: .infinity, alignment: .top)
        }
    }
}

struct CSSStack: View {
    let node: Node
    let placement: CSSPlacement?

    var body: some View {
        CSSLayout(container: CSSContainer(node.attributes, vertical: Self.isColumn(node)), fills: placement == .stretch(.horizontal)) {
            Children(node: node)
        }
    }

    static func isColumn(_ node: Node) -> Bool {
        switch node.attributes["direction"]?.string {
        case "vertical": true
        case "horizontal": false
        default: node.name == "vstack"
        }
    }
}
