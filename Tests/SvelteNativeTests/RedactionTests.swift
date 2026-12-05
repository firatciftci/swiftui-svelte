import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
struct RedactionTests {
    @Test func readsTheReasons() {
        #expect(Redaction.reasons(.string("")) == .placeholder)
        #expect(Redaction.reasons(.bool(true)) == .placeholder)
        #expect(Redaction.reasons(.string("placeholder")) == .placeholder)
        #expect(Redaction.reasons(.string("privacy")) == .privacy)
        #expect(Redaction.reasons(.string("invalidated")) == .invalidated)
        #expect(Redaction.reasons(.array([.string("privacy"), .string("invalidated")])) == [.privacy, .invalidated])
        #expect(Redaction.reasons(.bool(false)).isEmpty)
        #expect(Redaction.reasons(.string("blurred")).isEmpty)
        #expect(Redaction.reasons(nil).isEmpty)
    }

    private func coverage(_ attributes: [String: JSONValue], child: [String: JSONValue] = [:]) throws -> Double {
        let text = Node(id: 2, kind: .element, name: "span", text: "")
        text.setOwnAttributes(child.merging(["width": .number(120), "height": .number(30)]) { $1 })
        text.children = [Node(id: 3, kind: .text, name: "", text: "iiiiiiii")]
        let parent = Node(id: 1, kind: .element, name: "sn:column", text: "")
        parent.setOwnAttributes(attributes)
        parent.children = [text]
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: parent)).background(Color.white))
        renderer.scale = 1
        let pixels = try Pixels(renderer)
        var dark = 0
        for pixel in stride(from: 0, to: pixels.bytes.count, by: 4) where pixels.bytes[pixel] < 235 { dark += 1 }
        return Double(dark) / Double(pixels.bytes.count / 4)
    }

    @Test func drawsPlaceholderBlocksInPlaceOfText() throws {
        let plain = try coverage([:])
        let redacted = try coverage(["redacted": .string("placeholder")])

        #expect(redacted > plain * 2)
        let kept = try coverage(["redacted": .string("placeholder")], child: ["unredacted": .bool(true)])
        #expect(abs(kept - plain) < 0.01)
    }

    @Test func hidesPrivacySensitiveTextOnlyWhenPrivacyIsRedacted() throws {
        let plain = try coverage([:], child: ["privacysensitive": .bool(true)])
        let placeholder = try coverage(["redacted": .string("placeholder")], child: ["privacysensitive": .bool(true)])
        let privacy = try coverage(["redacted": .string("privacy")], child: ["privacysensitive": .bool(true)])
        let exposed = try coverage(["redacted": .string("privacy")])
        #expect(privacy > plain * 2)
        #expect(abs(placeholder - plain) < 0.01)
        #expect(abs(exposed - plain) < 0.01)
    }
}
