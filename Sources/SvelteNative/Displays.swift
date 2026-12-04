import SwiftUI

struct GaugeElement: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        let lower = attributes["min"]?.number ?? 0
        let upper = max(lower, attributes["max"]?.number ?? 1)
        let value = min(max(attributes["value"]?.number ?? lower, lower), upper)
        let gauge = Gauge(value: value, in: lower...upper) {
            Children(node: node)
        } currentValueLabel: {
            if let current = attributes["current"]?.string { Text(current) }
        } minimumValueLabel: {
            if let minimum = attributes["minlabel"]?.string { Text(minimum) }
        } maximumValueLabel: {
            if let maximum = attributes["maxlabel"]?.string { Text(maximum) }
        }
        switch attributes["variant"]?.string {
        case "circular": gauge.gaugeStyle(.accessoryCircular)
        case "circularCapacity": gauge.gaugeStyle(.accessoryCircularCapacity)
        case "linear": gauge.gaugeStyle(.accessoryLinear)
        case "linearCapacity": gauge.gaugeStyle(.accessoryLinearCapacity)
        default: gauge
        }
    }
}

struct FormLabel: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.labelsVisibility) private var labelsVisibility

    static func view(of node: Node) -> any View {
        let children = node.renderedChildren
        let control = children.first { Node.labeledControls.contains($0.name) }
        let text = children.filter { $0.id != control?.id }
        guard let control, let labeled = labeled(control, by: text) else { return Self(node: node) }
        return NodeShape.view(of: control, rendering: labeled)
    }

    var body: some View {
        let children = node.renderedChildren
        let control = children.first { Node.labeledControls.contains($0.name) }
        let text = children.filter { $0.id != control?.id }
        if let control, control.name == "select", SelectControl.listsChoices(control) {
            if labelsVisibility != .hidden { HStack { NodeList(nodes: text) } }
            AnyView(Self.content(control, labeledBy: text))
        } else {
            LabeledContent {
                if let control { AnyView(Self.content(control, labeledBy: text)) }
            } label: {
                let target = control ?? Forms.element(id: node.attributes["for"]?.string, in: Array(runtime.store.roots.values))
                if let target, let activation = Self.activation(of: target) {
                    Button {
                        activate(target, activation)
                    } label: {
                        NodeList(nodes: text).contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityRemoveTraits(.isButton)
                    .accessibilityAddTraits(.isStaticText)
                } else {
                    NodeList(nodes: text)
                }
            }
        }
    }

    private static func labeled(_ control: Node, by text: Array<Node>) -> (any View)? {
        if control.name == "select", SelectControl.drawsLabel(control) { return SelectControl(node: control, labelNodes: text) }
        guard control.name == "input", ["checkbox", "radio"].contains(control.attributes["type"]?.string) else { return nil }
        return InputElement.view(of: control, labelNodes: text)
    }

    private static func content(_ control: Node, labeledBy text: Array<Node>) -> any View {
        guard control.name == "select" else { return NodeShape.view(of: control) }
        return NodeShape.view(of: control, rendering: SelectControl(node: control, labelNodes: text).labelsHidden())
    }

    enum Activation: Equatable {
        case toggle, check, focus, click
    }

    private static let typed: Set<String?> = [nil, "text", "email", "password", "search", "tel", "url", "number"]

    static func activation(of target: Node) -> Activation? {
        let type = target.attributes["type"]?.string
        let isEditable = target.attributes["readonly"]?.isTrue != true
        switch target.name {
        case "input" where type == "checkbox": return .toggle
        case "input" where type == "radio": return .check
        case "input" where typed.contains(type) && isEditable: return .focus
        case "textarea" where isEditable: return .focus
        case "button": return .click
        default: return nil
        }
    }

    private func activate(_ target: Node, _ activation: Activation) {
        switch activation {
        case .toggle: runtime.commit(target, "checked", to: .bool(target.attributes["checked"]?.isTrue != true))
        case .check: runtime.commit(target, "checked", to: .bool(true))
        case .focus: runtime.focus(target)
        case .click: runtime.dispatch(target.id, "click")
        }
    }
}

struct UnavailableElement: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        if attributes["variant"]?.string == "search" {
            if let query = attributes["query"]?.string, !query.isEmpty {
                ContentUnavailableView.search(text: query)
            } else {
                ContentUnavailableView.search
            }
        } else {
            ContentUnavailableView {
                if let label = node.attachment("label") {
                    Children(node: label)
                } else if let icon = IconImage.image(attributes, size: 48) {
                    Label {
                        Text(attributes["title"]?.string ?? "")
                    } icon: {
                        icon
                    }
                } else {
                    Text(attributes["title"]?.string ?? "")
                }
            } description: {
                if let description = attributes["description"]?.string { Text(description) }
            } actions: {
                Children(node: node)
            }
        }
    }
}

struct MenuElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let menu = Group {
            if node.listens(to: "primaryaction") {
                Menu {
                    items
                } label: {
                    label
                } primaryAction: {
                    runtime.dispatch(node.id, "primaryaction")
                }
            } else {
                Menu {
                    items
                } label: {
                    label
                }
            }
        }
        .ifLet(Self.order(node.attributes["order"]?.string)) { $0.menuOrder($1) }
        switch node.attributes["variant"]?.string {
        case "button": menu.menuStyle(.button)
        case "borderlessButton":
            #if os(macOS)
                menu.menuStyle(.borderlessButton)
            #else
                menu.menuStyle(.button).buttonStyle(.borderless)
            #endif
        default: menu
        }
    }

    private var items: some View {
        ForEach(node.renderedChildren) { MenuItem(node: $0) }
    }

    @ViewBuilder private var label: some View {
        let attributes = node.attributes
        if let label = node.attachment("label") {
            Children(node: label)
        } else if let icon = IconImage.image(attributes) {
            Label {
                Text(attributes["title"]?.string ?? "")
            } icon: {
                icon
            }
        } else {
            Text(attributes["title"]?.string ?? "")
        }
    }

    static func order(_ name: String?) -> MenuOrder? {
        switch name {
        case "automatic": return .automatic
        case "fixed": return .fixed
        #if !os(macOS)
            case "priority": return .priority
        #endif
        default: return nil
        }
    }
}

struct MenuItem: View {
    let node: Node

    var body: some View {
        switch node.name {
        case "button": ActionButton(node: node)
        case "input" where node.attributes["type"]?.string == "checkbox": MenuToggle(node: node)
        case "select": SelectControl(node: node)
        case "label": MenuLabel(node: node)
        case "hr": Divider()
        case "sn-menu": MenuElement(node: node)
        case "sn-section":
            Section {
                ForEach(node.renderedChildren) { Self(node: $0) }
            } header: {
                if let header = node.attributes["header"]?.string { Text(header) }
            }
        default: NodeView(node: node)
        }
    }
}

struct ContextMenu: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        AnyView(menu(content))
    }

    private func menu(_ content: Content) -> any View {
        guard let preview = node.slotted("preview") else { return content.contextMenu { items } }
        return content.contextMenu {
            items
        } preview: {
            NodeView(node: preview).environment(runtime)
        }
    }

    private var items: some View {
        ForEach(node.renderedChildren) { MenuItem(node: $0) }.environment(runtime)
    }
}

private struct MenuLabel: View {
    let node: Node

    var body: some View {
        let children = node.renderedChildren
        if let select = children.first(where: { $0.name == "select" }) {
            AnyView(NodeShape.view(of: select, rendering: SelectControl(node: select, labelNodes: children.filter { $0.id != select.id })))
        } else {
            NodeView(node: node)
        }
    }
}

private struct MenuToggle: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        Toggle(
            isOn: Binding {
                node.attributes["checked"]?.isTrue ?? false
            } set: { value in
                runtime.commit(node, "checked", to: .bool(value))
            }
        ) {
            PlainLabel(node: node)
        }
    }
}

struct PlainLabel: View {
    let node: Node
    @Environment(\.textBase) private var base
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        ForEach(node.renderedChildren) { child in
            switch child.name {
            case "sn-icon": Symbol(node: child)
            case "p", "span": Styles.text(child, base: base, dynamicTypeSize: dynamicTypeSize)
            case "sn-label": LabelElement(node: child)
            default: Text(Whitespace.normal.collapsed(child.text))
            }
        }
    }
}
