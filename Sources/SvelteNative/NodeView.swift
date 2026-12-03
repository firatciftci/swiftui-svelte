import SwiftUI

struct NodeView: View {
    let node: Node
    var isBoxItem = false
    var flow: Axis?

    static let multiple: Set<String> = [
        "sheet", "fullscreencover", "popover", "sn-inspector", "sn-swipe-actions", "sn-tab", "sn-toolbar", "sn-section", "group",
    ]

    var body: AnyView {
        AnyView(NodeShape.view(of: node, isBoxItem: isBoxItem, flow: flow))
    }
}

struct NodeList: View {
    let nodes: Array<Node>

    var body: some View {
        ForEach(nodes) { NodeView(node: $0) }
    }
}

enum InputElement {
    static func view(of node: Node, labelNodes: Array<Node> = []) -> any View {
        switch node.attributes["type"]?.string {
        case "checkbox": CheckboxElement(node: node, labelNodes: labelNodes)
        case "radio": RadioElement(node: node, labelNodes: labelNodes)
        case "range": RangeControl(node: node)
        case "number": NumberInputControl(node: node)
        case "color": ColorControl(node: node)
        case "date", "time", "datetime-local", "month", "week": DateInputControl(node: node)
        default: TextInputControl(node: node)
        }
    }
}

struct Children: View {
    let node: Node

    var body: some View {
        let isBox = BoxElement.isBox(node)
        let flow = isBox ? nil : FlexItem.axis(of: node)
        ForEach(node.renderedChildren) { child in
            NodeView(node: child, isBoxItem: isBox, flow: flow).layoutValue(key: BoxItemKey.self, value: isBox ? child : nil)
        }
    }
}

enum NodeShape {
    static func isBuiltIn(_ name: String) -> Bool {
        Node.attachments.contains(name) || Node.childOnly.contains(name)
            || !(element(of: Node(id: 0, kind: .element, name: name, text: ""), isBoxItem: false) is CustomElement)
    }

    static func view(of node: Node, isBoxItem: Bool = false, flow: Axis? = nil) -> any View {
        switch node.kind {
        case .text where isBoxItem:
            Text(Whitespace.normal.collapsed(node.text)).modifier(MinContentWords(node: node)).modifier(BoxItem(node: node))
        case .text:
            Text(Whitespace.normal.collapsed(node.text))
        case .fragment:
            VStack(spacing: 0) { Children(node: node) }.modifier(Presentations(node: node))
        case .element:
            view(of: node, rendering: element(of: node, isBoxItem: isBoxItem), isBoxItem: isBoxItem, flow: flow)
        }
    }

    static func view(of node: Node, rendering element: any View, isBoxItem: Bool = false, flow: Axis? = nil) -> any View {
        traits(of: node, modified(element, node, isBoxItem, flow))
    }

    private static func modified(_ element: any View, _ node: Node, _ isBoxItem: Bool, _ flow: Axis?) -> any View {
        var modifiers = node.modifiers.subtracting(.traits)
        if isBoxItem { modifiers.remove(.margins) }
        let shapedElement =
            ButtonElement.shapesLabel(node)
            ? boxed(ButtonElement(node: node, labelFlow: flow), node, isBoxItem)
            : shaped(element, node, modifiers, isBoxItem, flow)
        return hosted(behaved(shapedElement, node, modifiers), node, modifiers)
    }

    private static func boxed(_ element: any View, _ node: Node, _ isBoxItem: Bool) -> any View {
        isBoxItem ? element.applying(BoxItem(node: node)) : element
    }

    static func shaped(_ element: any View, _ node: Node, _ modifiers: ModifierSet, _ isBoxItem: Bool, _ flow: Axis?) -> any View {
        let attributes = node.attributes
        var view = element
        if modifiers.contains(.safeArea) { view = view.applying(SafeAreaInsets(node: node)) }
        if isBoxItem {
            view = view.applying(MinContentWords(node: node))
            if !BoxElement.isBox(node) { view = view.applying(Framing(attributes: Framing.unsized(attributes), isBounded: false)) }
            view = view.applying(BoxItem(node: node))
        } else if modifiers.contains(.framing), !BoxElement.isBox(node) {
            let sized = FlexItem.resolved(attributes, along: flow)
            let isBounded = modifiers.contains(.bounded) || ModifierSet(attributes: sized).contains(.bounded)
            view = view.applying(Framing(attributes: sized, isBounded: isBounded)).applying(Sizing(attributes: sized))
        }
        if modifiers.contains(.decorations) {
            view = view.applying(BorderBand(attributes: attributes, isInset: !BoxElement.isBox(node)))
        }
        if modifiers.contains(.typography) { view = view.applying(Typography(node: node)) }
        if modifiers.contains(.appearance) { view = view.applying(Appearance(attributes: attributes)) }
        if modifiers.contains(.decorations) { view = view.applying(Decorations(node: node)) }
        if modifiers.contains(.glass) { view = view.applying(GlassSurface(attributes: attributes)) }
        if modifiers.contains(.layers) { view = view.applying(Layers(node: node)) }
        if modifiers.contains(.transforms) { view = view.applying(Transforms(attributes: attributes)) }
        if modifiers.contains(.scrollEffects) { view = view.applying(ScrollEffects(attributes: attributes)) }
        if modifiers.contains(.sequenced) { view = view.applying(Sequences(attributes: attributes)) }
        if modifiers.contains(.appearance) { view = view.applying(Compositing(attributes: attributes)) }
        return view
    }

    private static func behaved(_ shaped: any View, _ node: Node, _ modifiers: ModifierSet) -> any View {
        let attributes = node.attributes
        var view = shaped
        if modifiers.contains(.accessible) { view = view.applying(Accessible(node: node)) }
        if modifiers.contains(.accessibilityFocused) { view = view.applying(AccessibilityFocus(node: node)) }
        if modifiers.contains(.lifecycle) { view = view.applying(Lifecycle(node: node)) }
        if modifiers.contains(.gestures) { view = view.applying(GestureHandlers(node: node)) }
        if modifiers.contains(.pointer) { view = view.applying(PointerEvents(node: node)) }
        if modifiers.contains(.keyboard) { view = view.applying(KeyboardHandlers(node: node)) }
        if modifiers.contains(.dragDrop) { view = view.applying(DragAndDrop(node: node)) }
        if modifiers.contains(.scrolling) { view = view.applying(ScrollVisibility(node: node)) }
        if modifiers.contains(.shared) {
            view = view.applying(SharedNamespace(node: node)).applying(MatchedGeometry(node: node)).applying(TransitionSource(node: node))
        }
        if modifiers.contains(.measured) { view = view.applying(Measured(node: node)) }
        if modifiers.contains(.resizing) { view = view.applying(Resizing(node: node)) }
        if modifiers.contains(.localized) { view = view.applying(Localized(attributes: attributes)) }
        if modifiers.contains(.preferences) { view = view.applying(Preferences(attributes: attributes)) }
        if modifiers.contains(.availability) { view = view.applying(Availability(node: node)) }
        return view
    }

    private static func hosted(_ behaved: any View, _ node: Node, _ modifiers: ModifierSet) -> any View {
        var view = behaved
        if node.hostsPresentations { view = view.applying(Presentations(node: node)) }
        if modifiers.contains(.animated) { view = view.applying(AnimatedChildren(node: node)) }
        if modifiers.contains(.attachments) { view = view.applying(Attachments(node: node)) }
        if Presenting.hosts.contains(node.name) || node.name == "sn-list" {
            view = view.applying(EditModeScope(isShared: node.name == "sn-list"))
        }
        if Presenting.hoisted.contains(node.name) || Presenting.anchored.contains(node.name) {
            view = view.applying(PresentedContent())
        }
        if node.ownsButtonFeedback, node.name != "button" { view = view.applying(StateFeedback(node: node)) }
        if node.tracksPresses { view = view.applying(PressTracking(isDraggable: node.listens(to: "drag"))) }
        if modifiers.contains(.margins) {
            view = view.applying(Margins(attributes: node.attributes, isCentered: modifiers.contains(.centered)))
        }
        return view
    }

    private static func traits(of node: Node, _ content: any View) -> any View {
        var view = content
        let isSpacer = node.name == "spacer"
        if isSpacer || node.modifiers.contains(.framing) {
            view = view.applying(LayoutPriority(priority: node.attributes["layoutpriority"]?.number ?? (isSpacer ? -1 : 0)))
        }
        if node.modifiers.contains(.gridCell) { view = view.applying(GridCell(attributes: node.attributes)) }
        if node.modifiers.contains(.aligned) {
            view = view.applying(AlignmentGuides(node.attributes["alignmentguide"]) ?? AlignmentGuides(guides: []))
        }
        if node.modifiers.contains(.rowTraits) { view = view.applying(RowTraits(node: node)) }
        return view
    }

    private static func element(of node: Node, isBoxItem: Bool) -> any View {
        if NodeView.multiple.contains(node.name) { return MultipleElement(node: node) }
        let attributes = node.attributes
        if BoxElement.isBox(node) { return BoxElement(node: node, isNested: isBoxItem) }
        let alignment = attributes["alignment"]?.string
        let spacing = attributes["spacing"]?.number.map { CGFloat($0) }
        switch node.name {
        case "sn-stack": return NavStack(node: node)
        case "sn-link": return NavLink(node: node)
        case "sn-screen": return Screen(node: node)
        case "sn-tabs": return Tabs(node: node)
        case "sn-split": return SplitView(node: node)
        case "vstack": return VStack(alignment: Styles.horizontalAlignment(alignment), spacing: spacing) { Children(node: node) }
        case "hstack": return HStack(alignment: Styles.verticalAlignment(alignment), spacing: spacing) { Children(node: node) }
        case "zstack": return ZStack(alignment: Styles.alignment(alignment)) { Children(node: node) }
        case "lazyvstack", "lazyhstack", "lazyvgrid", "lazyhgrid", "grid", "gridrow", "viewthatfits", "fieldset",
            "sn-control-group":
            return Container(node: node)
        case "rectangle", "roundedrectangle", "unevenroundedrectangle", "circleshape", "ellipseshape", "capsule", "pathshape":
            return ShapeElement(node: node)
        case "flowstack": return FlowElement(node: node)
        case "anylayout": return AnyLayoutElement(node: node)
        case "ios:arrangement": return ArrangementElement(node: node)
        case "reflowstack": return ReflowElement(node: node)
        case "scrollview": return ScrollElement(node: node)
        case "sn-list": return ListElement(node: node)
        case "ios:glass-effect": return GlassContainer(node: node)
        case "form":
            return Form { Children(node: node) }.modifier(ScrollContentBackground(value: attributes["scrollcontentbackground"]))
        case "spacer": return Spacer(minLength: attributes["minlength"]?.number.map { CGFloat($0) })
        case "sn-edit-button": return EditButtonElement()
        case "img": return ImageElement(node: node)
        case "p", "h1", "h2", "h3", "h4", "h5", "h6": return TextView(node: node)
        case "a": return LinkElement(node: node)
        case "sn-label": return LabelElement(node: node)
        case "sn-share": return ShareElement(node: node)
        case "sn-icon": return Symbol(node: node)
        case "button": return ButtonElement(node: node)
        case "input": return InputElement.view(of: node)
        case "textarea": return TextInputControl(node: node)
        case "select": return SelectControl(node: node)
        case "details": return DetailsControl(node: node)
        case "label": return FormLabel.view(of: node)
        case "output": return PlainLabel(node: node)
        case "time": return DateText(node: node)
        case "iframe": return WebPageElement(node: node)
        case "sn-date-picker":
            if node.attributes["multiple"]?.isTrue == true { return MultiDatePickerControl(node: node) }
            return DayPickerControl(node: node)
        case "meter": return GaugeElement(node: node)
        case "sn-timeline": return TimelineElement(node: node)
        case "sn-empty": return UnavailableElement(node: node)
        case "sn-menu": return MenuElement(node: node)
        case "progress": return ProgressControl(node: node)
        case "svg": return VectorGraphic(node: node)
        case "canvasview": return CanvasElement(node: node)
        case "ul", "ol": return MarkupList(node: node)
        case "table": return MarkupTable(node: node)
        case "sn-table": return TableElement(node: node)
        case "ios:tip": return TipElement(node: node)
        case "hr": return Divider()
        case "br": return EmptyView()
        case let name where Markup.inline.contains(name) || Markup.blocks.contains(name): return MarkupFlow(node: node)
        default: return CustomElement(node: node)
        }
    }
}

extension View {
    func applying(_ modifier: some ViewModifier) -> any View {
        self.modifier(modifier)
    }
}

private struct LayoutPriority: ViewModifier {
    let priority: Double

    func body(content: Content) -> some View {
        content.layoutPriority(priority)
    }
}

private struct MultipleElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        if node.name == "sn-section" {
            sectioned
                .ifLet(node.attachment("sn-section-actions")) { section, actions in
                    section.sectionActions { ForEach(actions.renderedChildren) { ActionButton(node: $0) } }
                }
                .modifier(SectionIndexLabel(label: node.attributes["indexlabel"]?.string))
        } else {
            Group { Children(node: node) }
        }
    }

    @ViewBuilder private var sectioned: some View {
        if node.attributes["expanded"] != nil || node.listens(to: "expandedchange") {
            Section(
                isExpanded: Binding {
                    node.attributes["expanded"]?.isTrue ?? true
                } set: { value in
                    runtime.edit(node, "expanded", to: .bool(value), event: "expandedchange")
                }
            ) {
                Rows(node: node)
            } header: {
                header
            }
        } else {
            Section {
                Rows(node: node)
            } header: {
                header
            } footer: {
                if let footer = node.attachment("footer") {
                    Children(node: footer)
                } else if let footer = node.attributes["footer"]?.string {
                    Text(footer)
                }
            }
        }
    }

    @ViewBuilder private var header: some View {
        if let header = node.attachment("header") {
            Children(node: header)
        } else if let header = node.attributes["header"]?.string {
            Text(header)
        }
    }
}

private struct ScrollElement: View {
    let node: Node

    var body: some View {
        let axes = Self.axes(node.attributes["axes"]?.string)
        ScrollView(axes) {
            if node.attributes["snap"]?.string == "view" || ScrollIDBinding.tracks(node) {
                Children(node: node).scrollTargetLayout()
            } else {
                Children(node: node)
            }
        }
        .modifier(ScrollIDBinding(node: node, anchor: axes == .horizontal ? .leading : .top))
        .modifier(Scrollable(node: node))
        .modifier(ScrollOptions(node: node))
    }

    private static func axes(_ name: String?) -> Axis.Set {
        switch name {
        case "horizontal": .horizontal
        case "both": [.horizontal, .vertical]
        default: .vertical
        }
    }
}

private struct NavStack: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        NavigationStack(
            path: Binding {
                node.renderedChildren.dropFirst().map(\.id)
            } set: { path in
                follow(path)
            }
        ) {
            Group {
                if let root = node.renderedChildren.first { page(root) }
            }
            .navigationDestination(for: Int.self) { id in
                if let screen = runtime.store.node(id) { page(screen) }
            }
        }
        .environment(\.stackBackground, node.attributes["containerbackground"])
        .environment(\.isInNavigationStack, true)
    }

    private func follow(_ path: Array<Int>) {
        let pushed = node.renderedChildren.dropFirst().map(\.id)
        if let link = StackPath.tappedLink(in: path, pushed: pushed).flatMap(runtime.store.node) {
            runtime.dispatch(link.id, "click", waits: true)
            if let value = link.attributes["value"] {
                runtime.edit(node, "path", to: StackPath.pushing(value, onto: node.attributes["path"]), event: "pathchange")
            }
        } else if path.count < pushed.count {
            runtime.dispatch(node.id, "pop", JSONValue(path.count), waits: true)
            if let path = StackPath.popping(node.attributes["path"], to: path.count) {
                runtime.edit(node, "path", to: path, event: "pathchange")
            }
        }
    }

    private func page(_ child: Node) -> some View {
        NodeView(node: child).modifier(
            ContainerBackground(value: child.name == "sn-screen" ? nil : node.attributes["containerbackground"]))
    }
}

private struct AnimatedChildren: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let animation = MotionCurve.from(attributes["animation"])?.animation
        let disablesAnimations = attributes["disablesanimations"]?.isTrue == true
        let transition = ContentTransitions.transition(attributes["contenttransition"], for: node)
        content
            .transformEnvironment(\.contentTransition) { if let transition { $0 = transition } }
            .animation(animation ?? .default, value: transition != nil ? ContentTransitions.content(of: node) : nil)
            .animation(animation, value: attributes["animated"]?.isTrue == true ? node.children.map(\.id) : nil)
            .transaction { if disablesAnimations { $0.disablesAnimations = true } }
    }
}

private struct RowTraits: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let attributes = node.attributes
        content
            .transition(MotionTransition.transition(for: attributes) ?? .opacity)
            .zIndex(attributes["zindex"]?.number ?? 0)
            .modifier(SwipeActions(node: node))
            .modifier(RowOptions(node: node))
    }
}

private struct Typography: ViewModifier {
    let node: Node
    @Environment(\.textBase) private var textBase

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let modifiers = node.modifiers
        let merged = textBase.merged(attributes)
        let textCase = attributes["textcase"]?.string
        content
            .overriding(\.font, with: Styles.font(attributes, inheriting: textBase))
            .transformEnvironment(\.textBase) { $0 = merged }
            .transformEnvironment(\.textCase) { value in
                switch textCase {
                case "uppercase": value = .uppercase
                case "lowercase": value = .lowercase
                case "capitalize", "none": value = nil
                default: break
                }
            }
            .gated(modifiers.contains(.italicized)) { $0.italic(merged.isItalic) }
            .gated(modifiers.contains(.designed)) { $0.fontDesign(merged.design) }
            .gated(modifiers.contains(.weighted)) { $0.fontWeight(merged.weight) }
            .gated(modifiers.contains(.colored)) { $0.foregroundStyle(Palette.style(merged.color) ?? AnyShapeStyle(.foreground)) }
            .gated(modifiers.contains(.tinted)) { $0.tint(merged.tint) }
            .overriding(\.controlSize, with: Inputs.controlSize(attributes["controlsize"]?.string))
            .overriding(\.imageScale, with: Styles.imageScale(attributes["imagescale"]?.string))
    }
}

private struct Appearance: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        let inset = Effects.boxShadows(attributes["boxshadow"]).filter(\.isInset)
        content
            .gated(attributes["drawinggroup"]?.isTrue == true) { $0.drawingGroup() }
            .background { if !inset.isEmpty { BoxShadows(layers: inset, shape: Effects.BoxShape(attributes), isInset: true) } }
            .background(Palette.style(attributes["background"]) ?? AnyShapeStyle(Color.clear))
            .clipShape(
                Unclipped(
                    shape: attributes["radius"]?.number.map {
                        AnyShape(RoundedRectangle(cornerRadius: $0, style: Effects.cornerStyle(attributes["cornerstyle"])))
                    })
            )
    }
}

private struct Compositing: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        content
            .opacity(attributes["opacity"]?.number ?? 1)
            .brightness(attributes["brightness"]?.number ?? 0)
            .colorMultiply(Palette.color(attributes["colormultiply"]?.string) ?? .white)
            .grayscale(attributes["grayscale"]?.number ?? (attributes["grayscale"]?.isTrue == true ? 1 : 0))
            .saturation(attributes["saturation"]?.number ?? 1)
            .contrast(attributes["contrast"]?.number ?? 1)
            .hueRotation(.degrees(attributes["huerotation"]?.number ?? 0))
            .gated(attributes["colorinvert"]?.isTrue == true) { $0.colorInvert() }
            .gated(attributes["luminancetoalpha"]?.isTrue == true) { $0.luminanceToAlpha() }
            .ifLet(ShaderSpec(attributes["shader"])) { $0.modifier(ShaderEffect(spec: $1)) }
            .blendMode(Effects.blendMode(attributes["blendmode"]?.string) ?? .normal)
            .gated(attributes["compositinggroup"]?.isTrue == true) { $0.compositingGroup() }
            .gated(attributes["geometrygroup"]?.isTrue == true) { $0.geometryGroup() }
            .ifLet(attributes["lighten"]?.number) { $0.modifier(Lightening(amount: $1)) }
    }
}

private struct Localized: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        let lang = attributes["lang"]?.string
        content
            .overriding(\.locale, with: lang.flatMap { $0.isEmpty ? nil : Locale(identifier: $0) })
            .typesettingLanguage(
                lang.map { $0.isEmpty ? TypesettingLanguage.automatic : .explicit(Locale.Language(identifier: $0)) } ?? .automatic,
                isEnabled: lang != nil
            )
            .overriding(\.layoutDirection, with: Styles.layoutDirection(attributes["dir"]?.string))
    }
}

private struct Attachments: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        content
            .ifLet(node.attachment("sn-search")) { $0.modifier(Searching(node: $1)) }
            .ifLet(node.attachment("contextmenu")) { $0.modifier(ContextMenu(node: $1)) }
            .ifLet(node.attachment("ios:scene-accessory")) { $0.modifier(SceneAccessory(node: $1)) }
            .ifLet(node.attachment("a11yrepresentation")) { $0.modifier(AccessibilityStandIn(node: $1)) }
            .gated(node.hasToolbarItems) { $0.modifier(Toolbars(node: node)) }
            .ifLet(Bars.role(node.attributes["toolbarrole"])) { $0.toolbarRole($1) }
            .modifier(PopoverTip(node: node))
    }
}

struct ActionButton: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        Button(role: Inputs.role(node.attributes["role"]?.string)) {
            runtime.dispatch(node.id, "click", waits: node.attributes["role"]?.string == "destructive")
        } label: {
            PlainLabel(node: node)
        }
        .tint(Palette.color(node.attributes["tint"]?.string))
    }
}

extension View {
    func overriding<Value>(_ key: WritableKeyPath<EnvironmentValues, Value>, with value: Value?) -> some View {
        transformEnvironment(key) { if let value { $0 = value } }
    }

    func overriding<Value>(_ key: WritableKeyPath<EnvironmentValues, Value?>, with value: Value?) -> some View {
        transformEnvironment(key) { if let value { $0 = value } }
    }

    @ViewBuilder
    func gated<Modified: View>(_ isOn: Bool, _ transform: (Self) -> Modified) -> some View {
        if isOn { transform(self) } else { self }
    }

    @ViewBuilder
    func ifLet<Value, Modified: View>(
        _ value: Value?, _ transform: (Self, Value) -> Modified
    ) -> some View {
        if let value { transform(self, value) } else { self }
    }
}
