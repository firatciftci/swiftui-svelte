import SwiftUI

enum Bars {
    static func visibility(_ value: JSONValue?) -> Visibility? {
        switch value {
        case .bool(false), .string("hidden"), .string("false"): .hidden
        case .bool(true), .string("visible"), .string("true"), .string(""): .visible
        case .string("automatic"): .automatic
        default: nil
        }
    }

    static func placement(_ name: String?) -> ToolbarItemPlacement {
        switch name {
        case "principal": return .principal
        case "primaryAction": return .primaryAction
        case "secondaryAction": return .secondaryAction
        case "confirmationAction": return .confirmationAction
        case "cancellationAction": return .cancellationAction
        case "destructiveAction": return .destructiveAction
        case "navigation": return .navigation
        case "status": return .status
        case "automatic": return .automatic
        default: break
        }
        #if os(macOS)
            switch name {
            case "leading": return .navigation
            case "bottom", "keyboard": return .automatic
            default: return .primaryAction
            }
        #else
            switch name {
            case "leading": return .topBarLeading
            case "bottom": return .bottomBar
            case "keyboard":
                #if os(visionOS)
                    return .automatic
                #else
                    return .keyboard
                #endif
            default: return .topBarTrailing
            }
        #endif
    }

    #if os(iOS)
        static func titleDisplayMode(_ name: String?) -> NavigationBarItem.TitleDisplayMode? {
            switch name {
            case "automatic": .automatic
            case "inline": .inline
            case "large": .large
            default: nil
            }
        }
    #endif
}

extension EnvironmentValues {
    @Entry var stackBackground: JSONValue?
    @Entry var isInNavigationStack = false
}

nonisolated enum StackPath {
    static func value(forLink id: Int) -> Int {
        -id - 1
    }

    static func tappedLink(in path: Array<Int>, pushed: Array<Int>) -> Int? {
        guard path.count == pushed.count + 1, path.dropLast().elementsEqual(pushed), let last = path.last, last < 0 else {
            return nil
        }
        return -last - 1
    }

    static func pushing(_ value: JSONValue, onto path: JSONValue?) -> JSONValue {
        guard case let .array(values) = path else { return .array([value]) }
        return .array(values + [value])
    }

    static func popping(_ path: JSONValue?, to depth: Int) -> JSONValue? {
        guard case let .array(values) = path else { return nil }
        return .array(Array(values.prefix(depth)))
    }
}

struct NavLink: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.isInNavigationStack) private var isInNavigationStack

    var body: some View {
        if isInNavigationStack {
            NavigationLink(value: StackPath.value(forLink: node.id)) { PlainLabel(node: node) }
        } else {
            Button {
                runtime.dispatch(node.id, "click")
            } label: {
                PlainLabel(node: node)
            }
        }
    }
}

struct PresentedContent: ViewModifier {
    func body(content: Content) -> some View {
        content.environment(\.isInNavigationStack, false)
    }
}

struct ContainerBackground: ViewModifier {
    let value: JSONValue?

    func body(content: Content) -> some View {
        #if os(iOS)
            content.ifLet(Palette.style(value)) { $0.containerBackground($1, for: .navigation) }
        #else
            content
        #endif
    }
}

struct Screen: View {
    let node: Node
    @Environment(\.stackBackground) private var stackBackground

    var body: some View {
        let attributes = node.attributes
        Group {
            Children(node: node)
        }
        .navigationTitle(attributes["title"]?.string ?? "")
        .modifier(Subtitle(text: attributes["subtitle"]?.string))
        .navigationBarBackButtonHidden(attributes["backbuttonhidden"]?.isTrue ?? false)
        .modifier(ZoomDestination(node: node))
        .modifier(ContainerBackground(value: attributes["containerbackground"] ?? stackBackground))
        #if os(iOS)
            .navigationBarTitleDisplayMode(Bars.titleDisplayMode(attributes["titledisplaymode"]?.string) ?? .automatic)
            .ifLet(Bars.visibility(attributes["navbarvisibility"])) { $0.toolbar($1, for: .navigationBar) }
            .ifLet(Bars.visibility(attributes["tabbarvisibility"])) { $0.toolbar($1, for: .tabBar) }
            .ifLet(Palette.style(attributes["navbarbackground"])) {
                $0.toolbarBackground($1, for: .navigationBar).toolbarBackgroundVisibility(.visible, for: .navigationBar)
            }
        #endif
    }
}

extension Node {
    var hasToolbarItems: Bool {
        children.contains { $0.name == "toolbar" || $0.name == "toolbarspacer" }
    }
}

struct Toolbars: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        content.toolbar {
            ForEach(node.children.filter { $0.name == "toolbar" || $0.name == "toolbarspacer" }) { item in
                if item.name == "toolbarspacer" {
                    ToolbarGap(node: item)
                } else {
                    ToolbarItemGroup(placement: Bars.placement(item.attributes["placement"]?.string)) {
                        ForEach(item.renderedChildren) { child in
                            if child.name == "btn" {
                                ActionButton(node: child)
                            } else {
                                NodeView(node: child)
                            }
                        }
                    }
                }
            }
        }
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

private struct Subtitle: ViewModifier {
    let text: String?

    func body(content: Content) -> some View {
        #if os(visionOS)
            content
        #else
            if let text, #available(iOS 26, macOS 26, *) {
                content.navigationSubtitle(text)
            } else {
                content
            }
        #endif
    }
}

struct Tabs: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let entries = node.renderedChildren.filter { $0.name == "tab" || $0.name == "tabsection" }
        let tabs = Self.tabs(in: entries)
        let selection = Binding {
            node.attributes["selection"] ?? tabs.first.map { Self.value(of: $0, in: tabs) } ?? .null
        } set: { value in
            runtime.edit(node, "selection", to: value, event: "selectionchange")
        }
        styled(entries, tabs, selection)
            .onChange(of: tabs.map(\.id)) { old, new in
                if let moved = Self.position(of: node.attributes["selection"], from: old, to: new, in: tabs) {
                    runtime.edit(node, "selection", to: .number(Double(moved)), event: "selectionchange")
                }
            }
    }

    static func position(of selection: JSONValue?, from old: Array<Int>, to new: Array<Int>, in tabs: Array<Node>) -> Int? {
        guard let index = selection?.integer, old.indices.contains(index) else { return nil }
        let id = old[index]
        guard let moved = new.firstIndex(of: id), moved != index, tabs[moved].attributes["value"] == nil else { return nil }
        return moved
    }

    @ViewBuilder private func styled(_ entries: Array<Node>, _ tabs: Array<Node>, _ selection: Binding<JSONValue>) -> some View {
        switch node.attributes["variant"]?.string {
        case "page":
            TabView(selection: selection) {
                ForEach(tabs) { NodeView(node: $0).tag(Self.value(of: $0, in: tabs)) }
            }
            #if !os(macOS)
                .tabViewStyle(.page(indexDisplayMode: Self.indexDisplayMode(node.attributes["indexdisplay"])))
            #endif
        case "sidebarAdaptable":
            tabView(entries, tabs, selection).tabViewStyle(.sidebarAdaptable)
                .modifier(DefaultTabPlacement(value: node.attributes["defaultplacement"]))
        case "tabBarOnly": tabView(entries, tabs, selection).tabViewStyle(.tabBarOnly)
        default: tabView(entries, tabs, selection)
        }
    }

    private func customizing(tabs content: some View) -> some View {
        let key = Self.customizationKey(node.attributes["customizationid"])
        return content.modifier(TabCustomizing(key: key)).id(key)
    }

    private func tabView(_ entries: Array<Node>, _ tabs: Array<Node>, _ selection: Binding<JSONValue>) -> some View {
        customizing(
            tabs: TabView(selection: selection) {
                if entries.contains(where: { $0.name == "tabsection" }) {
                    ForEach(entries) { entry in
                        if entry.name == "tabsection" {
                            TabSection(entry.attributes["title"]?.string ?? "") {
                                ForEach(entry.renderedChildren.filter { $0.name == "tab" }) { tab in
                                    TabEntry(node: tab, value: Self.value(of: tab, in: tabs))
                                }
                            }
                            .sectionActions {
                                ForEach(entry.attachment("sectionactions")?.renderedChildren ?? []) { ActionButton(node: $0) }
                            }
                            .customizationID("section-\(entry.attributes["title"]?.string ?? "")")
                            #if !os(macOS)
                                .customizationBehavior(Self.behavior(entry.attributes["customization"]), for: .sidebar, .tabBar)
                            #endif
                        } else {
                            TabEntry(node: entry, value: Self.value(of: entry, in: tabs))
                        }
                    }
                } else {
                    ForEach(tabs) { TabEntry(node: $0, value: Self.value(of: $0, in: tabs)) }
                }
            }
        )
        .modifier(TabBarMinimizing(name: node.attributes["minimize"]?.string))
        .modifier(BottomAccessory(node: node.attachment("bottomaccessory")))
        .modifier(SidebarBottomBar(node: node.attachment("sidebarbottombar")))
    }

    static func customizationKey(_ value: JSONValue?) -> String? {
        guard let id = value?.string, !id.isEmpty else { return nil }
        return "SvelteSwiftUI.tabs.\(id)"
    }

    static func customizationID(of value: JSONValue) -> String {
        value.string ?? "\(value)"
    }

    static func visibility(_ value: JSONValue?) -> Visibility {
        switch value?.string {
        case "hidden": .hidden
        case "visible": .visible
        default: .automatic
        }
    }

    static func placement(_ value: JSONValue?) -> AdaptableTabBarPlacement? {
        switch value?.string {
        case nil: nil
        #if !os(macOS)
            case "sidebar": .sidebar
        #endif
        case "tabBar": .tabBar
        default: .automatic
        }
    }

    #if !os(macOS)
        static func behavior(_ value: JSONValue?) -> TabCustomizationBehavior {
            switch value?.string {
            case "disabled": .disabled
            case "reorderable": .reorderable
            default: .automatic
            }
        }
    #endif

    static func tabs(in entries: Array<Node>) -> Array<Node> {
        var tabs: Array<Node> = []
        for entry in entries {
            if entry.name == "tabsection" {
                tabs.append(contentsOf: entry.renderedChildren.filter { $0.name == "tab" })
            } else {
                tabs.append(entry)
            }
        }
        return tabs
    }

    static func badge(_ value: JSONValue?) -> Text? {
        switch value {
        case let .number(count) where count != 0: Text(count, format: .number)
        case let .string(label) where !label.isEmpty: Text(label)
        default: nil
        }
    }

    static func value(of tab: Node, in tabs: Array<Node>) -> JSONValue {
        tab.attributes["value"] ?? .number(Double(tabs.firstIndex { $0 === tab } ?? 0))
    }

    #if !os(macOS)
        static func indexDisplayMode(_ value: JSONValue?) -> PageTabViewStyle.IndexDisplayMode {
            switch Bars.visibility(value) {
            case .visible: .always
            case .hidden: .never
            default: .automatic
            }
        }
    #endif
}

private struct TabEntry: @MainActor TabContent {
    let node: Node
    let value: JSONValue

    var body: some TabContent<JSONValue> {
        let attributes = node.attributes
        let isSearch = attributes["role"]?.string == "search"
        Tab(
            attributes["title"]?.string ?? "",
            systemImage: attributes["symbol"]?.string ?? (isSearch ? "magnifyingglass" : "circle"),
            value: value,
            role: isSearch ? .search : nil
        ) {
            NodeView(node: node)
        }
        .badge(Tabs.badge(attributes["badge"]))
        .customizationID(Tabs.customizationID(of: value))
        .defaultVisibility(Tabs.visibility(attributes["defaultvisibility"]), for: .tabBar)
        #if !os(macOS)
            .customizationBehavior(Tabs.behavior(attributes["customization"]), for: .sidebar, .tabBar)
        #endif
    }
}

private struct TabCustomizing: ViewModifier {
    @AppStorage private var customization: TabViewCustomization
    private let isStored: Bool

    init(key: String?) {
        _customization = AppStorage(wrappedValue: TabViewCustomization(), key ?? "SvelteSwiftUI.tabs")
        isStored = key != nil
    }

    func body(content: Content) -> some View {
        content.tabViewCustomization(isStored ? $customization : nil)
    }
}

struct BottomAccessory: ViewModifier {
    let node: Node?

    func body(content: Content) -> some View {
        #if os(iOS)
            if #available(iOS 26.1, *) {
                content.tabViewBottomAccessory(isEnabled: node != nil) {
                    if let node { AccessoryContent(node: node) }
                }
            } else if #available(iOS 26, *), let node {
                content.tabViewBottomAccessory { AccessoryContent(node: node) }
            } else {
                content
            }
        #else
            content
        #endif
    }

    #if os(iOS)
        @available(iOS 26, *)
        static func name(of placement: TabViewBottomAccessoryPlacement?) -> String? {
            switch placement {
            case .expanded: "expanded"
            case .inline: "inline"
            default: nil
            }
        }
    #endif
}

#if os(iOS)
    @available(iOS 26, *)
    private struct AccessoryContent: View {
        let node: Node
        @Environment(SvelteRuntime.self) private var runtime
        @Environment(\.tabViewBottomAccessoryPlacement) private var placement

        var body: some View {
            Children(node: node)
                .onChange(of: BottomAccessory.name(of: placement), initial: true) { _, name in
                    if let name { runtime.dispatch(node.id, "placementchange", .string(name)) }
                }
        }
    }
#endif

private struct SidebarBottomBar: ViewModifier {
    let node: Node?

    func body(content: Content) -> some View {
        content.tabViewSidebarBottomBar {
            if let node { Children(node: node) }
        }
    }
}

private struct TabBarMinimizing: ViewModifier {
    let name: String?

    func body(content: Content) -> some View {
        #if os(iOS)
            if #available(iOS 26, *), let behavior = Self.behavior(name) {
                content.tabBarMinimizeBehavior(behavior)
            } else {
                content
            }
        #else
            content
        #endif
    }

    #if os(iOS)
        @available(iOS 26, *)
        static func behavior(_ name: String?) -> TabBarMinimizeBehavior? {
            switch name {
            case "onScrollDown": .onScrollDown
            case "onScrollUp": .onScrollUp
            case "never": .never
            case "automatic": .automatic
            default: nil
            }
        }
    #endif
}

struct SplitView: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let columns = node.renderedChildren.filter { $0.kind == .element }
        let visibility = Binding {
            Self.visibility(node.attributes["visibility"]?.string)
        } set: { value in
            let name = Self.name(of: value)
            runtime.edit(node, "visibility", to: .string(name), event: "visibilitychange")
        }
        let compact = Binding {
            Self.column(node.attributes["compactcolumn"]?.string, count: columns.count)
        } set: { value in
            let name = Self.name(of: value)
            runtime.edit(node, "compactcolumn", to: .string(name), event: "compactcolumnchange")
        }
        Group {
            if columns.count >= 3 {
                NavigationSplitView(columnVisibility: visibility, preferredCompactColumn: compact) {
                    column(columns[0])
                } content: {
                    column(columns[1])
                } detail: {
                    column(columns[2])
                }
            } else {
                NavigationSplitView(columnVisibility: visibility, preferredCompactColumn: compact) {
                    column(columns.first)
                } detail: {
                    column(columns.count > 1 ? columns[1] : nil)
                }
            }
        }
        .modifier(SplitStyle(variant: node.attributes["variant"]?.string))
    }

    @ViewBuilder private func column(_ node: Node?) -> some View {
        if let node {
            NodeView(node: node).modifier(ColumnWidth(value: node.attributes["columnwidth"], isInspector: false))
        }
    }

    static func visibility(_ name: String?) -> NavigationSplitViewVisibility {
        switch name {
        case "all": .all
        case "doubleColumn": .doubleColumn
        case "detailOnly": .detailOnly
        default: .automatic
        }
    }

    private static let visibilityEncoder: JSONEncoder = {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        return encoder
    }()
    private static let automatic = try? visibilityEncoder.encode(NavigationSplitViewVisibility.automatic)

    static func name(of visibility: NavigationSplitViewVisibility) -> String {
        if let automatic, (try? visibilityEncoder.encode(visibility)) == automatic { return "automatic" }
        return switch visibility {
        case .all: "all"
        case .doubleColumn: "doubleColumn"
        case .detailOnly: "detailOnly"
        default: "automatic"
        }
    }

    static func column(_ name: String?, count: Int) -> NavigationSplitViewColumn {
        switch name {
        case "detail": .detail
        case "content" where count >= 3: .content
        default: .sidebar
        }
    }

    static func name(of column: NavigationSplitViewColumn) -> String {
        switch column {
        case .detail: "detail"
        case .content: "content"
        default: "sidebar"
        }
    }
}

private struct SplitStyle: ViewModifier {
    let variant: String?

    func body(content: Content) -> some View {
        switch variant {
        case "balanced": content.navigationSplitViewStyle(.balanced)
        case "prominentDetail": content.navigationSplitViewStyle(.prominentDetail)
        default: content
        }
    }
}

struct ColumnWidth: ViewModifier {
    let value: JSONValue?
    let isInspector: Bool

    func body(content: Content) -> some View {
        switch value {
        case let .number(width):
            #if os(visionOS)
                content.navigationSplitViewColumnWidth(width)
            #else
                if isInspector { content.inspectorColumnWidth(width) } else { content.navigationSplitViewColumnWidth(width) }
            #endif
        case let .object(widths):
            let minimum: CGFloat? = widths["min"]?.number.map { CGFloat($0) }
            let maximum: CGFloat? = widths["max"]?.number.map { CGFloat($0) }
            let ideal = CGFloat(widths["ideal"]?.number ?? 320)
            #if os(visionOS)
                content.navigationSplitViewColumnWidth(min: minimum, ideal: ideal, max: maximum)
            #else
                if isInspector {
                    content.inspectorColumnWidth(min: minimum, ideal: ideal, max: maximum)
                } else {
                    content.navigationSplitViewColumnWidth(min: minimum, ideal: ideal, max: maximum)
                }
            #endif
        default:
            content
        }
    }
}

private struct DefaultTabPlacement: ViewModifier {
    let value: JSONValue?

    func body(content: Content) -> some View {
        if let placement = Tabs.placement(value) {
            #if os(iOS)
                if #available(iOS 27, *) {
                    content.defaultAdaptableTabBarPlacement(placement).defaultTabBarPlacement(placement)
                } else {
                    content.defaultAdaptableTabBarPlacement(placement)
                }
            #else
                if #available(macOS 27, visionOS 27, *) {
                    content.defaultTabBarPlacement(placement)
                } else {
                    content
                }
            #endif
        } else {
            content
        }
    }
}
