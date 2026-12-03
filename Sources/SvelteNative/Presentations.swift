import SwiftUI

enum Presenting {
    static let names: Set<String> = hoisted.union(anchored).union(pickers)
    static let hoisted: Set<String> = ["alert", "fullscreencover", "sn-inspector", "sheet"]
    static let anchored: Set<String> = ["confirmationdialog", "popover"]
    static let pickers: Set<String> = ["fileexporter", "fileimporter", "photospicker"]
    static let hosts: Set<String> = ["sn-screen", "sn-tab", "sheet", "fullscreencover", "popover", "sn-inspector"]
    static let alertActions: Set<String> = ["button", "input"]

    static func detents(_ attributes: [String: JSONValue]) -> Set<PresentationDetent> {
        guard case let .array(items) = attributes["detents"] else { return [.large] }
        let detents = Set(items.compactMap(detent))
        return detents.isEmpty ? [.large] : detents
    }

    static func detent(_ value: JSONValue) -> PresentationDetent? {
        switch value {
        case .string("medium"): .medium
        case .string("large"): .large
        case let .object(options):
            if let fraction = options["fraction"]?.number, fraction > 0, fraction <= 1 {
                .fraction(fraction)
            } else if let points = options["points"]?.number, points > 0 {
                .height(points)
            } else {
                nil
            }
        default: nil
        }
    }

    static func backgroundInteraction(_ value: JSONValue?) -> PresentationBackgroundInteraction {
        switch value {
        case .bool(true), .string(""), .string("enabled"): .enabled
        case .bool(false), .string("false"), .string("disabled"): .disabled
        case let value?: detent(value).map { .enabled(upThrough: $0) } ?? .automatic
        case nil: .automatic
        }
    }

    enum Sizing {
        case automatic, page, form, fitted
    }

    static func sizing(_ name: String?) -> Sizing? {
        switch name {
        case "automatic": .automatic
        case "page": .page
        case "form": .form
        case "fitted": .fitted
        default: nil
        }
    }

    static func contentInteraction(_ name: String?) -> PresentationContentInteraction {
        switch name {
        case "resizes": .resizes
        case "scrolls": .scrolls
        default: .automatic
        }
    }

    static func blocksDismissal(_ attributes: [String: JSONValue], confirming: Bool, canConfirm: Bool) -> Bool {
        let isDismissible = attributes["dismissible"].map(\.isTrue) ?? true
        return !isDismissible || (confirming && !canConfirm)
    }

    static func adaptation(_ name: String?) -> PresentationAdaptation? {
        switch name {
        case "automatic": .automatic
        case "none": PresentationAdaptation.none
        case "popover": .popover
        case "sheet": .sheet
        case "fullScreenCover": .fullScreenCover
        default: nil
        }
    }

    static func edge(_ name: String?) -> Edge? {
        switch name {
        case "top": .top
        case "bottom": .bottom
        case "leading": .leading
        case "trailing": .trailing
        default: nil
        }
    }

    static func kind(of name: String) -> String {
        switch name {
        case "sn-inspector": "sheet"
        case _ where pickers.contains(name): "pickers"
        default: name
        }
    }

    static func waiting(_ presented: Array<Node>) -> Array<Node> {
        var shown: Set<String> = []
        return presented.filter { !shown.insert($0.name).inserted }
    }

    static func message(_ node: Node) -> String {
        node.renderedChildren.filter { $0.name == "p" }
            .map { String(Styles.attributedString($0).characters) }
            .joined(separator: "\n")
    }
}

struct Presentations: View {
    let node: Node

    var body: some View {
        ForEach(node.presentationKinds, id: \.self) { PresentationAnchor(node: node, kind: $0) }
    }
}

private struct PresentationAnchor: View {
    let node: Node
    let kind: String
    @Environment(SvelteRuntime.self) private var runtime
    @State private var hasAppeared = false
    private var placement = InspectorPlacement()

    var body: some View {
        AnyView(anchored(Color.clear)).onAppear { hasAppeared = true }
    }

    private func anchored(_ anchor: Color) -> any View {
        switch kind {
        case "sheet":
            let names = placement.isColumn ? ["sheet"] : ["sheet", "sn-inspector"]
            return anchor.sheet(item: presented(names)) { NodeView(node: $0).modifier(SheetOptions(node: $0)) }
        case "fullscreencover":
            #if os(macOS)
                return anchor.sheet(item: presented(["fullscreencover"])) { NodeView(node: $0).modifier(SheetOptions(node: $0)) }
            #else
                return anchor.fullScreenCover(item: presented(["fullscreencover"])) { NodeView(node: $0).modifier(SheetOptions(node: $0)) }
            #endif
        case "popover":
            let edge = Presenting.edge(node.attachment("popover")?.attributes["arrowedge"]?.string)
            return anchor.popover(item: presented(["popover"]), arrowEdge: edge) { popover in
                NodeView(node: popover)
                    .modifier(SheetOptions(node: popover))
                    .presentationCompactAdaptation(Presenting.adaptation(popover.attributes["adaptation"]?.string) ?? .automatic)
            }
        case "alert":
            let alert = presentation("alert")
            return anchor.alert(alert?.attributes["title"]?.string ?? "", isPresented: isPresented("alert"), presenting: alert) { alert in
                ForEach(alert.renderedChildren.filter { Presenting.alertActions.contains($0.name) }) { child in
                    if child.name == "button" { ActionButton(node: child) } else { AlertField(node: child) }
                }
            } message: { alert in
                Text(Presenting.message(alert))
            }
        case "confirmationdialog":
            let dialog = presentation("confirmationdialog")
            return anchor.confirmationDialog(
                dialog?.attributes["title"]?.string ?? "",
                isPresented: isPresented("confirmationdialog"),
                titleVisibility: Bars.visibility(dialog?.attributes["titlevisibility"]) ?? .automatic,
                presenting: dialog
            ) { dialog in
                ForEach(dialog.renderedChildren.filter { $0.name == "button" }) { ActionButton(node: $0) }
            } message: { dialog in
                let message = Presenting.message(dialog)
                if !message.isEmpty { Text(message) }
            }
        default:
            return anchor.modifier(
                FilePickers(
                    importer: presentation("fileimporter"), exporter: presentation("fileexporter"), photos: presentation("photospicker"))
            )
        }
    }

    private func presentation(_ name: String) -> Node? {
        guard hasAppeared else { return nil }
        return Presenting.hoisted.contains(name) ? node.presented.first { $0.name == name } : node.attachment(name)
    }

    private func presented(_ names: Array<String>) -> Binding<Node?> {
        let current = { names.lazy.compactMap(presentation).first }
        return Binding {
            current()
        } set: { value in
            if value == nil, let current = current() { runtime.dispatch(current.id, "presentedchange", .bool(false), waits: true) }
        }
    }

    private func isPresented(_ name: String) -> Binding<Bool> {
        Binding {
            presentation(name) != nil
        } set: { presented in
            if !presented, let current = presentation(name) { runtime.dispatch(current.id, "presentedchange", .bool(false), waits: true) }
        }
    }
}

private struct InspectorPlacement: DynamicProperty {
    #if os(iOS)
        @Environment(\.horizontalSizeClass) private var sizeClass
    #endif

    var isColumn: Bool {
        #if os(iOS)
            sizeClass != .compact
        #elseif os(visionOS)
            false
        #else
            true
        #endif
    }
}

struct InspectorColumn: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    private var placement = InspectorPlacement()

    func body(content: Content) -> some View {
        #if os(visionOS)
            content
        #else
            AnyView(column(content))
        #endif
    }

    #if !os(visionOS)
        private func column(_ content: Content) -> any View {
            guard placement.isColumn else { return content }
            let inspector = node.presented.first { $0.name == "sn-inspector" }
            let isPresented = Binding {
                inspector != nil
            } set: { presented in
                if !presented, let inspector { runtime.dispatch(inspector.id, "presentedchange", .bool(false), waits: true) }
            }
            return content.inspector(isPresented: isPresented) {
                if let inspector {
                    NodeView(node: inspector)
                        .modifier(SheetOptions(node: inspector))
                        .modifier(ColumnWidth(value: inspector.attributes["columnwidth"], isInspector: true))
                }
            }
        }
    #endif
}

private struct SheetOptions: ViewModifier {
    let node: Node

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let confirmation = node.attachment("dismissalconfirmation")
        content
            .presentationDetents(Presenting.detents(attributes))
            .presentationDragIndicator(Bars.visibility(attributes["dragindicator"]) ?? .automatic)
            .presentationBackgroundInteraction(Presenting.backgroundInteraction(attributes["backgroundinteraction"]))
            .presentationContentInteraction(Presenting.contentInteraction(attributes["contentinteraction"]?.string))
            .interactiveDismissDisabled(
                Presenting.blocksDismissal(attributes, confirming: confirmation != nil, canConfirm: DismissalConfirmation.isSystem)
            )
            .presentationCornerRadius(attributes["cornerradius"]?.number.map { CGFloat($0) })
            .modifier(SheetSizing(sizing: Presenting.sizing(attributes["sizing"]?.string) ?? .automatic))
            .modifier(PresentationBackdrop(value: attributes["presentationbackground"]))
            .modifier(DismissalConfirmation(node: confirmation, presentation: node))
            .modifier(ZoomDestination(node: node))
    }
}

private struct SheetSizing: ViewModifier {
    let sizing: Presenting.Sizing

    func body(content: Content) -> some View {
        switch sizing {
        case .automatic: content.presentationSizing(.automatic)
        case .page: content.presentationSizing(.page)
        case .form: content.presentationSizing(.form)
        case .fitted: content.presentationSizing(.fitted)
        }
    }
}

private struct DismissalConfirmation: ViewModifier {
    let node: Node?
    let presentation: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var isAsking = false

    static var isSystem: Bool {
        #if os(macOS)
            true
        #else
            false
        #endif
    }

    func body(content: Content) -> some View {
        let title = node?.attributes["title"]?.string ?? ""
        #if os(macOS)
            content.dismissalConfirmationDialog(title, shouldPresent: node != nil) {
                actions(dismissing: false)
            } message: {
                message
            }
        #else
            content
                .background {
                    if node != nil { DismissAttempts { isAsking = true } }
                }
                .confirmationDialog(title, isPresented: $isAsking, titleVisibility: .visible) {
                    actions(dismissing: true)
                } message: {
                    message
                }
                .onChange(of: node == nil) { _, isGone in
                    if isGone { isAsking = false }
                }
        #endif
    }

    @ViewBuilder private func actions(dismissing: Bool) -> some View {
        if let node {
            ForEach(node.renderedChildren.filter { $0.name == "button" }) { button in
                let role = Inputs.role(button.attributes["role"]?.string)
                Button(role: role) {
                    runtime.dispatch(button.id, "click")
                    if dismissing, role != .cancel { runtime.dispatch(presentation.id, "presentedchange", .bool(false), waits: true) }
                } label: {
                    PlainLabel(node: button)
                }
            }
        }
    }

    @ViewBuilder private var message: some View {
        if let node, case let text = Presenting.message(node), !text.isEmpty { Text(text) }
    }
}

#if canImport(UIKit)
    private struct DismissAttempts: UIViewControllerRepresentable {
        let onAttempt: () -> Void

        func makeUIViewController(context _: Context) -> Watcher { Watcher() }

        func updateUIViewController(_ watcher: Watcher, context _: Context) {
            watcher.proxy.onAttempt = onAttempt
            watcher.watch()
        }

        static func dismantleUIViewController(_ watcher: Watcher, coordinator _: ()) {
            watcher.stopWatching()
        }

        final class Watcher: UIViewController {
            let proxy = DelegateProxy()
            private weak var watched: UIPresentationController?

            override func viewDidAppear(_ animated: Bool) {
                super.viewDidAppear(animated)
                watch()
            }

            func watch() {
                var root: UIViewController = self
                while let parent = root.parent { root = parent }
                guard root.presentingViewController != nil, let controller = root.presentationController, controller.delegate !== proxy
                else {
                    return
                }
                proxy.original = controller.delegate
                watched = controller
                controller.delegate = proxy
            }

            func stopWatching() {
                if let watched, watched.delegate === proxy {
                    watched.delegate = proxy.original as? any UIAdaptivePresentationControllerDelegate
                }
            }
        }
    }

    private nonisolated final class DelegateProxy: NSObject {
        weak var original: AnyObject?
        var onAttempt: () -> Void = {}

        override func responds(to selector: Selector?) -> Bool {
            super.responds(to: selector) || original?.responds(to: selector) == true
        }

        override func forwardingTarget(for _: Selector?) -> Any? {
            original
        }
    }

    extension DelegateProxy: @MainActor UIAdaptivePresentationControllerDelegate {
        func presentationControllerDidAttemptToDismiss(_ controller: UIPresentationController) {
            onAttempt()
            (original as? any UIAdaptivePresentationControllerDelegate)?.presentationControllerDidAttemptToDismiss?(controller)
        }
    }
#endif

private struct PresentationBackdrop: ViewModifier {
    let value: JSONValue?

    @ViewBuilder func body(content: Content) -> some View {
        if value?.string == "clear" {
            content.presentationBackground(.clear)
        } else if case let .object(options)? = value {
            content.presentationBackground { GlassBackdrop(variant: options["glass"]?.string) }
        } else {
            content.ifLet(Palette.style(value)) { $0.presentationBackground($1) }
        }
    }
}

private struct GlassBackdrop: View {
    let variant: String?

    var body: some View {
        #if os(visionOS)
            Rectangle().fill(.regularMaterial)
        #else
            if #available(iOS 26, macOS 26, *) {
                let glass: Glass = variant == "clear" ? .clear : .regular
                Color.clear.glassEffect(glass, in: .rect)
            } else {
                Rectangle().fill(.regularMaterial)
            }
        #endif
    }
}

private struct AlertField: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let placeholder = node.attributes["placeholder"]?.string ?? ""
        let text = Binding {
            node.attributes["value"]?.string ?? ""
        } set: {
            runtime.edit(node, "value", to: .string($0), event: "input")
        }
        if node.attributes["type"]?.string == "password" {
            SecureField(placeholder, text: text)
        } else {
            TextField(placeholder, text: text)
        }
    }
}
