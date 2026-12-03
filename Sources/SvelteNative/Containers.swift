import SwiftUI

enum LayoutOptions {
    static func gridItems(_ value: JSONValue?) -> Array<GridItem> {
        switch value {
        case let .number(count) where count >= 1:
            Array(repeating: GridItem(.flexible()), count: value?.integer ?? 1)
        case let .array(items) where !items.isEmpty:
            items.map(gridItem)
        default:
            [GridItem(.flexible())]
        }
    }

    private static func gridItem(_ value: JSONValue) -> GridItem {
        guard case let .object(options) = value else { return GridItem(.flexible()) }
        let size: GridItem.Size =
            if let fixed = options["fixed"]?.number {
                .fixed(max(fixed, 0))
            } else if let minimum = options["adaptive"]?.number {
                .adaptive(minimum: max(minimum, 0), maximum: options["max"]?.number ?? .infinity)
            } else {
                .flexible(minimum: options["min"]?.number ?? 10, maximum: options["max"]?.number ?? .infinity)
            }
        return GridItem(
            size,
            spacing: options["spacing"]?.number.map { CGFloat($0) },
            alignment: options["alignment"]?.string.map(Styles.alignment)
        )
    }

    static func pinnedViews(_ value: JSONValue?) -> PinnedScrollableViews {
        switch value?.string {
        case "headers": .sectionHeaders
        case "footers": .sectionFooters
        case "both": [.sectionHeaders, .sectionFooters]
        default: []
        }
    }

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
        let attributes = node.attributes
        let spacing = attributes["spacing"]?.number.map { CGFloat($0) }
        let alignment = attributes["alignment"]?.string
        let pinned = LayoutOptions.pinnedViews(attributes["pinned"])
        switch node.name {
        case "lazyvstack":
            LazyVStack(alignment: Styles.horizontalAlignment(alignment), spacing: spacing, pinnedViews: pinned) { children }
        case "lazyhstack":
            LazyHStack(alignment: Styles.verticalAlignment(alignment), spacing: spacing, pinnedViews: pinned) { children }
        case "lazyvgrid":
            LazyVGrid(
                columns: LayoutOptions.gridItems(attributes["columns"]),
                alignment: Styles.horizontalAlignment(alignment),
                spacing: spacing,
                pinnedViews: pinned
            ) { children }
        case "lazyhgrid":
            LazyHGrid(
                rows: LayoutOptions.gridItems(attributes["rows"]),
                alignment: Styles.verticalAlignment(alignment),
                spacing: spacing,
                pinnedViews: pinned
            ) { children }
        case "grid":
            Grid(
                alignment: Styles.alignment(alignment),
                horizontalSpacing: attributes["hspacing"]?.number.map { CGFloat($0) } ?? spacing,
                verticalSpacing: attributes["vspacing"]?.number.map { CGFloat($0) } ?? spacing
            ) { children }
        case "gridrow":
            GridRow(alignment: alignment.map(Styles.verticalAlignment)) { children }
        case "viewthatfits":
            ViewThatFits(in: LayoutOptions.axes(attributes["axes"])) { children }
        case "fieldset" where Forms.isInForm(node, in: runtime.store):
            Section {
                children
            } header: {
                Title(node: node, slot: "legend")
            }
        case "fieldset":
            GroupBox {
                children
            } label: {
                Title(node: node, slot: "legend")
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

struct GridCell: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        content
            .gridCellColumns(max(attributes["colspan"]?.integer ?? 1, 1))
            .ifLet(attributes["columnalignment"]?.string.map(Styles.horizontalAlignment)) { $0.gridColumnAlignment($1) }
            .ifLet(UnitPoint(anchor: attributes["cellanchor"]?.string)) { $0.gridCellAnchor($1) }
    }
}

enum FlexItem {
    static func axis(of parent: Node) -> Axis? {
        switch parent.name {
        case "hstack", "lazyhstack": .horizontal
        case "vstack", "lazyvstack": .vertical
        default: nil
        }
    }

    static func resolved(_ attributes: [String: JSONValue], along axis: Axis?) -> [String: JSONValue] {
        guard let axis else { return attributes }
        var resolved = attributes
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
