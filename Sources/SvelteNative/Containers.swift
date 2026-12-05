import SwiftUI

enum LayoutOptions {
    static func axes(_ value: JSONValue?) -> Axis.Set {
        switch value?.string {
        case "horizontal": .horizontal
        case "vertical": .vertical
        default: [.horizontal, .vertical]
        }
    }
}

struct Container: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        switch node.name {
        case "fieldset" where Forms.isInForm(node, in: runtime.store):
            Section {
                children
            } header: {
                Title(node: node, slot: "legend").environment(\.hasContainerFont, true)
            }
        case "fieldset":
            GroupBox {
                children
            } label: {
                Title(node: node, slot: "legend").environment(\.hasContainerFont, true)
            }
        case "sn-control-group":
            ControlGroup {
                children
            } label: {
                Title(node: node, slot: "label")
            }
        default:
            children
        }
    }

    private var children: some View {
        Children(node: node)
    }
}

struct Title: View {
    let node: Node
    let slot: String

    var body: some View {
        if let label = node.attachment(slot) {
            Children(node: label)
        } else if let title = node.attributes["title"]?.string {
            Text(title)
        }
    }
}

struct DetailsControl: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        DisclosureGroup(
            isExpanded: Binding {
                node.attributes["open"]?.isTrue ?? false
            } set: { value in
                runtime.edit(node, "open", to: .bool(value), event: "toggle")
            }
        ) {
            Children(node: node)
        } label: {
            Title(node: node, slot: "summary")
        }
    }
}

enum FlexItem {
    static func axis(of parent: Node) -> Axis? {
        switch parent.name {
        case LoweredStack.row: .horizontal
        case LoweredStack.column: .vertical
        default: nil
        }
    }

    static func resolved(_ attributes: [String: JSONValue], along axis: Axis?, stretching: Bool = false) -> [String: JSONValue] {
        guard let axis else { return attributes }
        var resolved = attributes
        let cross = axis == .horizontal ? ("height", "maxheight", "top") : ("width", "maxwidth", "leading")
        if stretching, attributes[cross.0] == nil, attributes[cross.1] == nil {
            resolved[cross.1] = .string("infinity")
            resolved["framealignment"] = attributes["framealignment"] ?? .string(cross.2)
        }
        if attributes["grow"]?.isTrue == true {
            let key = axis == .horizontal ? "maxwidth" : "maxheight"
            resolved[key] = attributes[key] ?? .string("infinity")
            resolved["framealignment"] = attributes["framealignment"] ?? .string(axis == .horizontal ? "leading" : "top")
        }
        if attributes["shrink"] == .bool(false) {
            resolved["fixedsize"] = attributes["fixedsize"] ?? .string(axis == .horizontal ? "horizontal" : "vertical")
        }
        return resolved
    }
}
