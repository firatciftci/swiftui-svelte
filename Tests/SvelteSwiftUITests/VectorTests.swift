import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct VectorTests {
    private func element(_ name: String, _ id: Int, _ attributes: [String: JSONValue], _ children: Array<Node> = []) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func reds(_ svg: Node, at points: Array<CGPoint>) throws -> Array<Bool> {
        let renderer = ImageRenderer(content: VectorGraphic(node: svg).background(Color.white))
        renderer.scale = 1
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        var pixels: Array<UInt8> = []
        var width = 0
        for _ in 0..<3 where !pixels.contains(where: { $0 != 0 }) {
            let image = try #require(renderer.cgImage)
            width = image.width
            pixels = Array(repeating: 0, count: image.width * image.height * 4)
            let context = try #require(
                CGContext(
                    data: &pixels, width: image.width, height: image.height, bitsPerComponent: 8,
                    bytesPerRow: image.width * 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
            context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        }
        return points.map { point in
            let offset = (Int(point.y) * width + Int(point.x)) * 4
            return pixels[offset] > 200 && pixels[offset + 1] < 60
        }
    }

    @Test func drawsANestedSVGInItsOwnViewportAndViewBox() throws {
        let square: [String: JSONValue] = ["width": .number(20), "height": .number(20), "fill": .string("#ff0000")]
        let nested = element(
            "svg", 2,
            ["x": .number(50), "width": .number(50), "height": .string("50%"), "viewBox": .string("0 0 10 10")],
            [element("rect", 3, square)])
        let svg = element("svg", 1, ["width": .number(100), "height": .number(100), "viewBox": .string("0 0 100 100")], [nested])
        let points = [CGPoint(x: 75, y: 25), CGPoint(x: 52, y: 2), CGPoint(x: 5, y: 5), CGPoint(x: 75, y: 75), CGPoint(x: 25, y: 75)]
        #expect(try reds(svg, at: points) == [true, true, false, false, false])
    }

    @Test func movesANestedSVGWithoutAViewBoxAndClipsIt() throws {
        let wide: [String: JSONValue] = ["width": .number(80), "height": .number(10), "fill": .string("#ff0000")]
        let nested = element(
            "svg", 2, ["x": .number(10), "y": .number(60), "width": .number(30), "height": .number(30)], [element("rect", 3, wide)])
        let svg = element("svg", 1, ["width": .number(100), "height": .number(100)], [nested])
        let points = [CGPoint(x: 15, y: 65), CGPoint(x: 35, y: 65), CGPoint(x: 50, y: 65), CGPoint(x: 5, y: 5)]
        #expect(try reds(svg, at: points) == [true, true, false, false])
    }

    @Test func passesTheRootsPresentationAttributesDownToItsShapes() {
        let svg = Node(id: 1, kind: .element, name: "svg", text: "")
        svg.setOwnAttributes([
            "fill": .string("none"), "stroke": .string("currentColor"), "stroke-width": .number(2),
            "style": .string("stroke-linecap: round"), "viewBox": .string("0 0 24 24"),
        ])
        let style = Vector.rootStyle(Vector.Item(svg))
        #expect(style.fill == nil)
        if case .current = style.stroke {} else { Issue.record("The stroke isn't currentColor.") }
        #expect(style.strokeWidth == 2)
        #expect(style.lineCap == .round)
    }

    @Test func keepsTheDefaultStyleOfARootWithoutPresentationAttributes() {
        let svg = Node(id: 1, kind: .element, name: "svg", text: "")
        svg.setOwnAttributes(["viewBox": .string("0 0 24 24")])
        let style = Vector.rootStyle(Vector.Item(svg))
        if case .color = style.fill {} else { Issue.record("The fill isn't black.") }
        #expect(style.stroke == nil)
    }

    @Test func hidesTheDrawingWhenAriaHiddenIsTrueAsABooleanOrAString() {
        #expect(Vector.isHidden(["aria-hidden": .bool(true)]))
        #expect(Vector.isHidden(["aria-hidden": .string("true")]))
        #expect(!Vector.isHidden(["aria-hidden": .bool(false)]))
        #expect(!Vector.isHidden(["aria-hidden": .string("false")]))
        #expect(!Vector.isHidden([:]))
    }
}
