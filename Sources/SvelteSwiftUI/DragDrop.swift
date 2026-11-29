import CoreTransferable
import SwiftUI
import UniformTypeIdentifiers

nonisolated extension UTType {
    static let svelteValue = UTType(exportedAs: "dev.swiftui-svelte.value", conformingTo: .json)
}

nonisolated struct DragPayload: Transferable, Codable, Equatable {
    let value: JSONValue

    init(value: JSONValue) {
        self.value = value
    }

    init?(_ attributes: [String: JSONValue]) {
        guard let value = attributes["draggable"], value != .null, value != false else { return nil }
        self.value = value
    }

    init(from decoder: any Decoder) throws {
        value = try JSONValue(from: decoder)
    }

    func encode(to encoder: any Encoder) throws {
        try value.encode(to: encoder)
    }

    private var text: String {
        if case let .string(text) = value { text } else { "" }
    }

    static var transferRepresentation: some TransferRepresentation {
        CodableRepresentation(contentType: .svelteValue)
        ProxyRepresentation(exporting: \.text).exportingCondition {
            if case .string = $0.value { true } else { false }
        }
        ProxyRepresentation { (text: String) in Self(value: .string(text)) }
        ProxyRepresentation { (url: URL) in Self(value: .string(url.absoluteString)) }
    }

    static func drop(_ items: Array<Self>, at location: CGPoint) -> JSONValue {
        ["items": .array(items.map(\.value)), "location": Gestures.point(location)]
    }
}

struct DragAndDrop: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        dragging(content, DragPayload(node.attributes), preview: node.attachment("dragpreview"))
            .gated(node.listens(to: "drop")) {
                $0.dropDestination(for: DragPayload.self) { items, location in
                    runtime.dispatch(node.id, "drop", DragPayload.drop(items, at: location))
                    return true
                } isTargeted: { isTargeted in
                    if node.listens(to: "droptargetchange") { runtime.dispatch(node.id, "droptargetchange", .bool(isTargeted)) }
                }
            }
    }

    @ViewBuilder private func dragging(_ content: Content, _ payload: DragPayload?, preview: Node?) -> some View {
        if let payload, let preview {
            content.draggable(payload) { Children(node: preview).environment(runtime) }
        } else if let payload {
            content.draggable(payload)
        } else {
            content
        }
    }
}
