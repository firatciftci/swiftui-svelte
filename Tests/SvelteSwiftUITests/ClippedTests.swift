import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct ClippedTests {
    private func pixel(_ attributes: [String: JSONValue], at point: (Int, Int)) throws -> Array<Int> {
        let child = Node(id: 2, kind: .element, name: "rectangle", text: "")
        child.setOwnAttributes(["fill": .string("#ff0000"), "width": .number(20), "height": .number(20), "scale": .number(2)])
        let parent = Node(id: 1, kind: .element, name: "zstack", text: "")
        parent.setOwnAttributes(attributes.merging(["width": .number(20), "height": .number(20)]) { $1 })
        parent.children = [child]
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: parent)).padding(20).background(Color.white))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var pixels = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: &pixels, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        let index = (point.1 * image.width + point.0) * 4
        return pixels[index..<index + 4].map(Int.init)
    }

    @Test func cutsAScaledChildAtTheFrameOnlyWhenClipped() throws {
        let overflow = try pixel([:], at: (15, 15))
        let inside = try pixel(["clipped": .bool(true)], at: (30, 30))
        let cut = try pixel(["clipped": .bool(true)], at: (15, 15))
        let unset = try pixel(["clipped": .bool(false)], at: (15, 15))
        #expect(overflow[0] > 220 && overflow[1] < 40)
        #expect(inside[0] > 220 && inside[1] < 40)
        #expect(cut[0] > 220 && cut[1] > 220)
        #expect(unset[0] > 220 && unset[1] < 40)
    }

    @Test func keepsTheRadiusShapeForBoxShadowsWhenClipped() {
        let shape = Effects.BoxShape(["clipped": .bool(true), "radius": .number(8)])
        guard case let .rounded(corners, _) = shape else {
            Issue.record("Expected a rounded box shape, got \(shape).")
            return
        }
        #expect(corners.topLeading == 8)
    }
}
