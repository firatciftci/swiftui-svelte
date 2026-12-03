import SwiftUI

extension Node {
    var hasToolbarItems: Bool {
        children.contains { $0.name == "sn-toolbar" || $0.name == "sn-toolbar-spacer" }
    }
}

struct Toolbars: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        AnyView(toolbars(content))
    }

    private func toolbars(_ content: Content) -> any View {
        let items = node.children.filter { $0.name == "sn-toolbar" || $0.name == "sn-toolbar-spacer" }
        let id = items.lazy.compactMap { $0.attributes["customizationid"]?.string }.first
        let view = content.toolbar {
            ForEach(items.filter { id == nil || $0.attributes["customizationid"]?.string != id }) { item in
                if item.name == "sn-toolbar-spacer" {
                    ToolbarGap(node: item)
                } else {
                    PrioritizedGroup(node: item)
                }
            }
        }
        guard let id else { return view }
        return view.toolbar(id: id) {
            ForEach(items.filter { $0.attributes["customizationid"]?.string == id }) { toolbar in
                ForEach(Array(toolbar.renderedChildren.enumerated()), id: \.element.id) { index, child in
                    PrioritizedItem(toolbar: toolbar, child: child, id: Bars.itemID(child, at: index))
                }
            }
        }
    }
}

private struct ToolbarChild: View {
    let node: Node

    var body: some View {
        if node.name == "button" {
            ActionButton(node: node)
        } else {
            NodeView(node: node)
        }
    }
}

private struct PrioritizedGroup: ToolbarContent {
    let node: Node

    var body: some ToolbarContent {
        let group = ToolbarItemGroup(placement: Bars.placement(node.attributes["placement"]?.string)) {
            ForEach(node.renderedChildren) { ToolbarChild(node: $0) }
        }
        #if os(visionOS)
            group
        #else
            if #available(iOS 27, macOS 26.1, *) {
                group.visibilityPriority(Bars.priority(node.attributes["visibilitypriority"]) ?? .automatic)
            } else {
                group
            }
        #endif
    }
}

private struct PrioritizedItem: CustomizableToolbarContent {
    let toolbar: Node
    let child: Node
    let id: String

    var body: some CustomizableToolbarContent {
        let item = ToolbarItem(id: id, placement: Bars.placement(toolbar.attributes["placement"]?.string)) {
            ToolbarChild(node: child)
        }
        #if os(visionOS)
            item
        #else
            if #available(iOS 27, macOS 26.1, *) {
                item.visibilityPriority(Bars.priority(toolbar.attributes["visibilitypriority"]) ?? .automatic)
            } else {
                item
            }
        #endif
    }
}

private struct ToolbarGap: ToolbarContent {
    let node: Node

    var body: some ToolbarContent {
        #if !os(visionOS)
            if #available(iOS 26, macOS 26, *) {
                let placement = Bars.placement(node.attributes["placement"]?.string)
                if node.attributes["variant"]?.string == "fixed" {
                    ToolbarSpacer(.fixed, placement: placement)
                } else {
                    ToolbarSpacer(.flexible, placement: placement)
                }
            }
        #endif
    }
}
