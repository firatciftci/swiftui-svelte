import SwiftUI
import TipKit

struct NodeTip: Tip {
    let id: String
    let heading: String
    let detail: String?
    let icon: Image?
    let choices: Array<(id: String, title: String)>

    var title: Text { Text(heading) }
    var message: Text? { detail.map { Text($0) } }
    var image: Image? { icon }
    var actions: Array<Action> { choices.map { Action(id: $0.id, title: $0.title) } }

    @MainActor private static var isConfigured = false

    @MainActor static func parse(_ value: JSONValue?, icons: JSONValue? = nil) -> Self? {
        guard case let .object(fields) = value, let id = fields["id"]?.string, let title = fields["title"]?.string else { return nil }
        if !isConfigured {
            isConfigured = true
            try? Tips.configure()
        }
        var choices: Array<(id: String, title: String)> = []
        if case let .array(actions) = fields["actions"] {
            for case let .object(action) in actions {
                guard let title = action["title"]?.string else { continue }
                choices.append((action["id"]?.string ?? title, title))
            }
        }
        return Self(
            id: id, heading: title, detail: fields["message"]?.string, icon: IconImage.image(key: fields["icon"]?.string, in: icons),
            choices: choices)
    }

    static func edge(_ value: JSONValue?) -> Edge? {
        guard case let .object(fields) = value else { return nil }
        switch fields["edge"]?.string {
        case "top": return .top
        case "bottom": return .bottom
        case "leading": return .leading
        case "trailing": return .trailing
        default: return nil
        }
    }

    static func isInvalidated(_ value: JSONValue?) -> Bool {
        guard case let .object(fields) = value else { return false }
        return fields["invalidated"]?.isTrue == true
    }
}

struct TipElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let value = node.attributes["tip"]
        if let tip = NodeTip.parse(value, icons: node.attributes["icons"]) {
            TipView(tip, arrowEdge: NodeTip.edge(value)) { action in
                runtime.dispatch(node.id, "tipaction", .string(action.id))
            }
            .modifier(TipInvalidation(tip: tip, isInvalidated: NodeTip.isInvalidated(value)))
        }
    }
}

struct PopoverTip: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let value = node.attributes["popovertip"]
        let tip = NodeTip.parse(value, icons: node.attributes["icons"])
        content
            .popoverTip(tip, arrowEdge: NodeTip.edge(value) ?? .top) { action in
                runtime.dispatch(node.id, "tipaction", .string(action.id))
            }
            .modifier(TipInvalidation(tip: tip, isInvalidated: NodeTip.isInvalidated(value)))
    }
}

private struct TipInvalidation: ViewModifier {
    let tip: NodeTip?
    let isInvalidated: Bool

    func body(content: Content) -> some View {
        content.onChange(of: isInvalidated, initial: true) { _, invalidated in
            if invalidated { tip?.invalidate(reason: .actionPerformed) }
        }
    }
}
