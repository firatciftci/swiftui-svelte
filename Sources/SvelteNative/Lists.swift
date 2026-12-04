import SwiftUI

enum Lists {
    enum Selection {
        case disabled, single, multiple
    }

    static func selection(of node: Node) -> Selection {
        if node.attributes["multiple"]?.isTrue == true { return .multiple }
        if node.attributes["selection"] != nil || node.listens(to: "selectionchange") { return .single }
        return .disabled
    }

    static func tags(in node: Node) -> Array<JSONValue> {
        var tags: Array<JSONValue> = []
        for child in node.children where child.kind == .element {
            if let tag = child.attributes["tag"] { tags.append(tag) }
            tags.append(contentsOf: Self.tags(in: child))
        }
        return tags
    }
}

struct ListElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        AnyView(list)
    }

    private var list: any View {
        let attributes = node.attributes
        var view: any View =
            switch Lists.selection(of: node) {
            case .multiple: List(selection: multipleSelection) { Rows(node: node) }
            case .single: List(selection: singleSelection) { Rows(node: node) }
            case .disabled: List { Rows(node: node) }
            }
        switch attributes["variant"]?.string {
        case "plain": view = view.listStyle(.plain)
        case "inset": view = view.listStyle(.inset)
        case "sidebar": view = view.listStyle(.sidebar)
        #if !os(macOS)
            case "grouped": view = view.listStyle(.grouped)
            case "insetGrouped": view = view.listStyle(.insetGrouped)
        #endif
        default: break
        }
        if ScrollIDBinding.tracks(node) { view = view.applying(ListIDBinding(node: node)) }
        view = view.applying(Scrollable(node: node))
        if node.modifiers.contains(.scrollStyled) || node.modifiers.contains(.scrollObserved) {
            view = view.applying(ScrollOptions(node: node))
        }
        #if os(iOS) || os(visionOS)
            if let visibility = Bars.visibility(attributes["sectionindex"]), #available(iOS 26, visionOS 26, *) {
                view = view.listSectionIndexVisibility(visibility)
            }
        #endif
        if node.modifiers.contains(.editTracked) { view = view.applying(Editing(node: node)) }
        if let visibility = Bars.visibility(attributes["scrollcontentbackground"]) { view = view.scrollContentBackground(visibility) }
        #if !os(macOS)
            if node.modifiers.contains(.scrollStyled) { view = view.listRowSpacing(attributes["rowspacing"]?.number.map { CGFloat($0) }) }
        #endif
        view = Accessible.identified(view, attributes["testid"]?.string)
        return view
    }

    private var singleSelection: Binding<JSONValue?> {
        Binding {
            node.attributes["selection"].flatMap { $0 == .null ? nil : $0 }
        } set: { value in
            let value = value ?? .null
            runtime.edit(node, "selection", to: value, event: "selectionchange")
        }
    }

    private var multipleSelection: Binding<Set<JSONValue>> {
        Binding {
            guard case let .array(values) = node.attributes["selection"] else { return [] }
            return Set(values)
        } set: { values in
            let value = JSONValue.array(Lists.tags(in: node).filter(values.contains))
            runtime.edit(node, "selection", to: value, event: "selectionchange")
        }
    }
}

struct Rows: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        editable(ForEach(node.renderedChildren) { NodeView(node: $0) })
    }

    private func editable(_ rows: some DynamicViewContent) -> some View {
        let id = node.id
        return
            rows
            .onDelete(
                perform: node.listens(to: "delete")
                    ? { offsets in runtime.dispatch(id, "delete", .array(offsets.map { JSONValue($0) }), waits: true) } : nil
            )
            .onMove(
                perform: node.listens(to: "move")
                    ? { source, destination in
                        runtime.dispatch(
                            id, "move", ["from": .array(source.map { JSONValue($0) }), "to": JSONValue(destination)], waits: true)
                    } : nil
            )
    }
}

struct VisibleRowTracking: ViewModifier {
    let id: Int
    @Environment(\.visibleRows) private var visibleRows

    func body(content: Content) -> some View {
        content.ifLet(visibleRows) { view, rows in
            view
                .onScrollVisibilityChange(threshold: 0.5) { visible in
                    if visible { rows.ids.insert(id) } else { rows.ids.remove(id) }
                }
                .onDisappear { rows.ids.remove(id) }
        }
    }
}

struct SwipeActions: ViewModifier {
    let actions: Node
    let edge: HorizontalEdge

    static func actions(of node: Node, edge: HorizontalEdge) -> Node? {
        node.children.last { child in
            child.kind == .element && child.name == "sn-swipe-actions"
                && (child.attributes["edge"]?.string == "leading") == (edge == .leading)
        }
    }

    func body(content: Content) -> some View {
        content.swipeActions(edge: edge, allowsFullSwipe: actions.attributes["fullswipe"]?.isTrue != false) {
            ForEach(actions.renderedChildren) { ActionButton(node: $0) }
        }
    }
}

struct EditModeScope: ViewModifier {
    let isShared: Bool
    #if os(iOS) || os(visionOS)
        @Environment(\.editMode) private var inherited
        @State private var mode = EditMode.inactive
    #endif

    func body(content: Content) -> some View {
        #if os(iOS) || os(visionOS)
            let own = Binding {
                mode
            } set: {
                mode = $0
            }
            content.environment(\.editMode, isShared ? inherited ?? own : own)
        #else
            content
        #endif
    }
}

struct EditButtonElement: View {
    var body: some View {
        #if os(iOS) || os(visionOS)
            EditButton()
        #endif
    }
}

private struct Editing: ViewModifier {
    let node: Node
    #if os(iOS) || os(visionOS)
        @Environment(SvelteRuntime.self) private var runtime
        @Environment(\.editMode) private var mode
    #endif

    func body(content: Content) -> some View {
        #if os(iOS) || os(visionOS)
            let requested = node.attributes["editing"].map(\.isTrue)
            let current = mode?.wrappedValue
            content
                .onAppear {
                    guard let requested, requested != (current == .active) else { return }
                    mode?.wrappedValue = requested ? .active : .inactive
                }
                .onChange(of: requested) { _, requested in
                    guard let requested, requested != (mode?.wrappedValue == .active) else { return }
                    withAnimation { mode?.wrappedValue = requested ? .active : .inactive }
                }
                .onChange(of: current) { _, current in
                    guard let current, current != .transient else { return }
                    let isActive = current == .active
                    guard isActive != (requested ?? false) else { return }
                    runtime.edit(node, "editing", to: .bool(isActive), event: "editingchange")
                }
        #else
            content
        #endif
    }
}

@Observable final class VisibleRows {
    var ids: Set<Int> = []
}

extension EnvironmentValues {
    @Entry var visibleRows: VisibleRows?
}

private struct ListIDBinding: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var rows = VisibleRows()
    @State private var isScrolling = false

    func body(content: Content) -> some View {
        let tagged = ScrollIDBinding.tagged(in: node)
        let top = tagged.first { rows.ids.contains($0.id) }?.attributes["tag"] ?? .null
        ScrollViewReader { proxy in
            content
                .environment(\.visibleRows, rows)
                .onChange(of: node.attributes["scrollid"], initial: true) { _, wanted in
                    guard let wanted, wanted != .null, wanted != top,
                        let id = tagged.first(where: { $0.attributes["tag"] == wanted })?.id
                    else { return }
                    DispatchQueue.main.async { proxy.scrollTo(id, anchor: .top) }
                }
                .onScrollPhaseChange { _, phase in
                    isScrolling = [.tracking, .interacting, .decelerating].contains(phase)
                    if !isScrolling { report(top) }
                }
                .onChange(of: top) { _, tag in
                    if isScrolling { report(tag) }
                }
        }
    }

    private func report(_ tag: JSONValue) {
        guard tag != node.attributes["scrollid"] ?? .null else { return }
        runtime.edit(node, "scrollid", to: tag, event: "scrollidchange")
    }
}
