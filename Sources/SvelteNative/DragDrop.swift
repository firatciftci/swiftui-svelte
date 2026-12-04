import CoreTransferable
import SwiftUI
import UniformTypeIdentifiers

nonisolated extension UTType {
    static let svelteValue = UTType(exportedAs: "dev.sveltenative.value", conformingTo: .json)
}

nonisolated struct DragPayload: Transferable, Codable, Equatable {
    let value: JSONValue

    init(value: JSONValue) {
        self.value = value
    }

    static func isDraggable(_ value: JSONValue?) -> Bool {
        value == true || value == "true"
    }

    init(from decoder: any Decoder) throws {
        value = try JSONValue(from: decoder)
    }

    func encode(to encoder: any Encoder) throws {
        try value.encode(to: encoder)
    }

    private var plainText: String? {
        if case let .object(formats) = value, case let .string(text) = formats["text/plain"] { text } else { nil }
    }

    static var transferRepresentation: some TransferRepresentation {
        CodableRepresentation(contentType: .svelteValue)
        ProxyRepresentation(exporting: { $0.plainText ?? "" }).exportingCondition { $0.plainText != nil }
        ProxyRepresentation { (text: String) in Self(value: ["text/plain": .string(text)]) }
        ProxyRepresentation { (url: URL) in
            Self(value: ["text/uri-list": .string(url.absoluteString), "text/plain": .string(url.absoluteString)])
        }
    }

    static func drop(_ items: Array<Self>, at location: CGPoint, origin: CGPoint = .zero) -> JSONValue {
        [
            "items": .array(items.map(\.value)), "location": Gestures.point(location),
            "client": Gestures.point(CGPoint(x: location.x + origin.x, y: location.y + origin.y)),
        ]
    }
}

struct DragAndDrop: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var origin = CGPoint.zero

    func body(content: Content) -> some View {
        dragging(content, isDraggable: DragPayload.isDraggable(node.attributes["draggable"]), preview: node.attachment("sn-drag-image"))
            .gated(node.listens(to: "drop") || node.listens(to: "droptargetchange")) {
                $0.onGeometryChange(for: CGPoint.self, of: { $0.frame(in: .global).origin }, action: { origin = $0 })
                    .dropDestination(for: DragPayload.self) { items, location in
                        runtime.dispatch(node.id, "drop", DragPayload.drop(items, at: location, origin: origin))
                        return true
                    } isTargeted: { isTargeted in
                        if node.listens(to: "droptargetchange") { runtime.dispatch(node.id, "droptargetchange", .bool(isTargeted)) }
                    }
            }
    }

    @ViewBuilder private func dragging(_ content: Content, isDraggable: Bool, preview: Node?) -> some View {
        let id = node.id
        if isDraggable, let preview {
            content.draggable(runtime.dragData(id)) { Children(node: preview).environment(runtime) }
        } else if isDraggable {
            content.draggable(runtime.dragData(id))
        } else {
            content
        }
    }
}
