import CoreTransferable
import Foundation
import Testing
import UniformTypeIdentifiers

@testable import SvelteSwiftUI

struct DragDropTests {
    private func load<Item: Transferable>(_ type: Item.Type, from provider: NSItemProvider) async throws -> Item {
        try await withCheckedThrowingContinuation { continuation in
            _ = provider.loadTransferable(type: type) { continuation.resume(with: $0) }
        }
    }

    @Test func carriesAnyJSONValueToAnotherElement() async throws {
        let value: JSONValue = ["name": "Apple", "count": 3, "tags": ["red", true, .null]]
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
        text.register(DragPayload(value: "Apple"))
        #expect(try await load(String.self, from: text) == "Apple")
        let object = NSItemProvider()
        object.register(DragPayload(value: ["name": "Apple"]))
        #expect(!object.registeredContentTypes.contains { $0.conforms(to: .plainText) })
    }

    @Test func takesTextAndLinksFromOtherApps() async throws {
        let text = NSItemProvider()
        text.register("From another app")
        #expect(try await load(DragPayload.self, from: text).value == "From another app")
        let url = try #require(URL(string: "https://www.swift.org"))
        let link = NSItemProvider()
        link.register(url)
        #expect(try await load(DragPayload.self, from: link).value == "https://www.swift.org")
    }

    @Test func turnsDraggingOffForFalseOrNothing() {
        #expect(DragPayload(["draggable": ["id": 1]])?.value == ["id": 1])
        #expect(DragPayload(["draggable": 0])?.value == 0)
        #expect(DragPayload(["draggable": false]) == nil)
        #expect(DragPayload(["draggable": .null]) == nil)
        #expect(DragPayload([:]) == nil)
    }

    @Test func reportsTheDroppedValuesAndWhereTheyLanded() {
        let drop = DragPayload.drop([DragPayload(value: "a"), DragPayload(value: ["id": 2])], at: CGPoint(x: 12, y: 30.5))
        #expect(drop == ["items": ["a", ["id": 2]], "location": ["x": 12, "y": 30.5]])
    }
}
