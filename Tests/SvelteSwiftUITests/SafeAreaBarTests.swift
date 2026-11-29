import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct SafeAreaBarTests {
    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        let node = Node(id: 0, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func redRows(_ attachment: String, edge: String) throws -> Int {
        let content = element("rectangle", ["fill": .string("#ff0000"), "maxheight": .string("infinity")])
        let bar = element(
            attachment, ["edge": .string(edge), "spacing": .number(0)],
            [element("rectangle", ["fill": .string("#0000ff"), "height": .number(30)])])
        let parent = element("zstack", ["width": .number(40), "height": .number(100)], [content, bar])
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: parent)).background(Color.white))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var pixels = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: &pixels, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        var rows = 0
        for row in 0..<image.height {
            let index = (row * image.width + image.width / 2) * 4
            if pixels[index] > 200, pixels[index + 2] < 60 { rows += 1 }
        }
        return rows
    }

    @Test func keepsBarsOutOfTheContent() {
        let bar = element("safeareabar")
        let card = element("zstack", [:], [element("txt"), bar])
        #expect(card.renderedChildren.map(\.name) == ["txt"])
        #expect(card.attachment("safeareabar") === bar)
        #expect(ModifierSet.byAttachment["safeareabar"] == .safeArea)
    }

    @Test func insetsTheContentForABarOnEachEdge() throws {
        #expect(try redRows("safeareainset", edge: "bottom") == 70)
        for edge in ["top", "bottom"] {
            #expect(try redRows("safeareabar", edge: edge) == 70, "\(edge)")
        }
    }

    private func padded(_ attributes: [String: JSONValue], row: Int = 18) throws -> Array<Int> {
        let rect = element(
            "rectangle", attributes.merging(["fill": .string("#ff0000"), "width": .number(40), "height": .number(40)]) { $1 })
        let content = VStack { AnyView(NodeShape.view(of: rect)) }.safeAreaPadding(.top, 20).background(Color.white)
        let renderer = ImageRenderer(content: content)
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var pixels = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: &pixels, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        let index = (row * image.width + image.width / 2) * 4
        return pixels[index..<index + 4].map(Int.init)
    }

    @Test func keepsTheContentInPlaceWithTheBackgroundExtension() throws {
        #expect(try padded([:]) == [255, 255, 255, 255])
        for attributes: [String: JSONValue] in [[:], ["backgroundextensioneffect": .bool(true)]] {
            let inside = try padded(attributes, row: 40)
            #expect(inside[0] > 220 && inside[1] < 90 && inside[2] < 90, "\(attributes): \(inside)")
        }
    }
}
