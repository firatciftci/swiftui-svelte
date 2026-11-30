import SwiftUI
import Testing

@testable import SvelteSwiftUI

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
        let text = Node(id: 2, kind: .element, name: "txt", text: "")
        text.setOwnAttributes(child.merging(["width": .number(120), "height": .number(30)]) { $1 })
        text.children = [Node(id: 3, kind: .text, name: "", text: "iiiiiiii")]
        let parent = Node(id: 1, kind: .element, name: "vstack", text: "")
        parent.setOwnAttributes(attributes)
        parent.children = [text]
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: parent)).background(Color.white))
        renderer.scale = 1
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        var pixels: Array<UInt8> = []
        for _ in 0..<3 where !pixels.contains(where: { $0 != 0 }) {
            let image = try #require(renderer.cgImage)
            pixels = Array(repeating: 0, count: image.width * image.height * 4)
            let context = try #require(
                CGContext(
                    data: &pixels, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                    space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
            context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        }
        var dark = 0
        for pixel in stride(from: 0, to: pixels.count, by: 4) where pixels[pixel] < 235 { dark += 1 }
        return Double(dark) / Double(pixels.count / 4)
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
