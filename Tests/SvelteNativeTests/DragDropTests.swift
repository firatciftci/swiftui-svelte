import CoreTransferable
import Foundation
import Testing
import UniformTypeIdentifiers

@testable import SvelteNative

struct DragDropTests {
    private func load<Item: Transferable>(_ type: Item.Type, from provider: NSItemProvider) async throws -> Item {
        try await withCheckedThrowingContinuation { continuation in
            _ = provider.loadTransferable(type: type) { continuation.resume(with: $0) }
        }
    }

    @Test func carriesAnyJSONValueToAnotherElement() async throws {
        let value: JSONValue = ["application/json": #"{"name":"Apple","count":3}"#, "text/plain": "Apple"]
        let provider = NSItemProvider()
        provider.register(DragPayload(value: value))
        #expect(provider.registeredContentTypes.first == .svelteValue)
        #expect(try await load(DragPayload.self, from: provider).value == value)
    }

    @Test(arguments: ["template/ios/__APP_NAME__/Info.plist", "example/ios/SvelteHost/Info.plist"])
    func declaresItsTypeAsJSONInTheAppsInfoPlist(path: String) throws {
        let url = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../\(path)")
        let plist = try #require(try PropertyListSerialization.propertyList(from: Data(contentsOf: url), format: nil) as? [String: Any])
        let declarations = try #require(plist["UTExportedTypeDeclarations"] as? Array<[String: Any]>)
        let declaration = try #require(declarations.first { $0["UTTypeIdentifier"] as? String == UTType.svelteValue.identifier })
        #expect(declaration["UTTypeConformsTo"] as? Array<String> == [UTType.json.identifier])
    }

    @Test func offersAStringToOtherAppsAsText() async throws {
        let text = NSItemProvider()
        text.register(DragPayload(value: ["text/plain": "Apple"]))
        #expect(try await load(String.self, from: text) == "Apple")
        let object = NSItemProvider()
        object.register(DragPayload(value: ["application/json": #"{"name":"Apple"}"#]))
        #expect(!object.registeredContentTypes.contains { $0.conforms(to: .plainText) })
    }

    @Test func takesTextAndLinksFromOtherApps() async throws {
        let text = NSItemProvider()
        text.register("From another app")
        #expect(try await load(DragPayload.self, from: text).value == ["text/plain": "From another app"])
        let url = try #require(URL(string: "https://www.swift.org"))
        let link = NSItemProvider()
        link.register(url)
        #expect(
            try await load(DragPayload.self, from: link).value
                == ["text/uri-list": "https://www.swift.org", "text/plain": "https://www.swift.org"])
    }

    @Test func dragsOnlyWhenDraggableIsTrue() {
        #expect(DragPayload.isDraggable(true))
        #expect(DragPayload.isDraggable("true"))
        #expect(!DragPayload.isDraggable(false))
        #expect(!DragPayload.isDraggable("false"))
        #expect(!DragPayload.isDraggable(.null))
        #expect(!DragPayload.isDraggable(nil))
    }

    @Test func reportsTheDroppedValuesAndWhereTheyLanded() {
        let drop = DragPayload.drop(
            [DragPayload(value: ["text/plain": "a"]), DragPayload(value: ["application/json": "2"])], at: CGPoint(x: 12, y: 30.5),
            origin: CGPoint(x: 8, y: 100))
        #expect(
            drop == [
                "items": [["text/plain": "a"], ["application/json": "2"]], "location": ["x": 12, "y": 30.5],
                "client": ["x": 20, "y": 130.5],
            ])
    }

    @MainActor @Test func keepsTheDragImageOutOfTheContent() {
        let image = Node(id: 2, kind: .element, name: "sn-drag-image", text: "")
        let ticket = Node(id: 1, kind: .element, name: "sn:row", text: "")
        ticket.children = [Node(id: 3, kind: .element, name: "p", text: ""), image]
        #expect(ticket.renderedChildren.map(\.id) == [3])
        #expect(ticket.attachment("sn-drag-image") === image)
        #expect(ModifierSet.byAttachment["sn-drag-image"] == .dragDrop)
    }
}
