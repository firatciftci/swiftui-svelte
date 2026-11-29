import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct CanvasTests {
    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        let node = Node(id: 0, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func bitmap(_ view: some View) throws -> (width: Int, data: Array<UInt8>) {
        let renderer = ImageRenderer(content: view)
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var data = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: &data, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        return (image.width, data)
    }

    private func pixel(_ bitmap: (width: Int, data: Array<UInt8>), _ x: Int, _ y: Int) -> Array<Int> {
        let offset = (y * bitmap.width + x) * 4
        return bitmap.data[offset..<offset + 4].map(Int.init)
    }

    private func isRed(_ pixel: Array<Int>) -> Bool {
        pixel[0] > 200 && pixel[1] < 100 && pixel[2] < 100
    }

    private var shapes: Array<Node> {
        [
            element("rect", ["x": .number(10), "y": .number(10), "width": .number(30), "height": .number(20), "fill": .string("red")]),
            element(
                "circle",
                [
                    "cx": .number(70), "cy": .number(60), "r": .number(20), "fill": .string("none"), "stroke": .string("blue"),
                    "stroke-width": .number(4),
                ]),
            element("g", ["fill": .string("green")], [element("path", ["d": .string("M10 70 L40 70 L25 95 Z")])]),
        ]
    }

    @Test func drawsTheSameChildrenAsAnSVG() throws {
        let svg = try bitmap(
            VectorGraphic(node: element("svg", ["width": .number(100), "height": .number(100)], shapes)).background(.white))
        let canvas = try bitmap(CanvasElement(node: element("canvasview", [:], shapes)).frame(width: 100, height: 100).background(.white))
        #expect(isRed(pixel(canvas, 25, 20)))
        #expect(pixel(canvas, 50, 60)[2] > 200)
        #expect(canvas.data == svg.data)
    }

    @Test func drawsFiveHundredCirclesInOneCanvas() throws {
        var circles: Array<Node> = []
        for index in 0..<500 {
            let attributes: [String: JSONValue] = [
                "cx": .number(Double(index % 25) * 8 + 4), "cy": .number(Double(index / 25) * 8 + 4), "r": .number(3),
                "fill": .string(index.isMultiple(of: 2) ? "red" : "blue"),
            ]
            circles.append(element("circle", attributes))
        }
        let node = element("canvasview", [:], circles)
        let image = try bitmap(CanvasElement(node: node).frame(width: 200, height: 160).background(.white))
        #expect(isRed(pixel(image, 4, 4)))
        #expect(pixel(image, 12, 4)[2] > 200)
        #expect(pixel(image, 196, 156)[2] > 200)
        #expect(pixel(image, 8, 8) == [255, 255, 255, 255])
    }

    @Test func scalesItsViewBoxToFitTheFrame() throws {
        let square = element("rect", ["width": .number(5), "height": .number(5), "fill": .string("red")])
        let node = element("canvasview", ["viewBox": .string("0 0 10 10")], [square])
        let image = try bitmap(CanvasElement(node: node).frame(width: 100, height: 100).background(.white))
        #expect(isRed(pixel(image, 45, 45)))
        #expect(pixel(image, 55, 55) == [255, 255, 255, 255])
    }

    @Test func drawsItsChildrenInTheirOwnPaintsOnly() throws {
        let square = element("rect", ["width": .number(20), "height": .number(20)])
        let node = element("canvasview", ["fill": .string("blue")], [square, element("g", ["fill": .string("blue")], [square])])
        let image = try bitmap(CanvasElement(node: node).frame(width: 40, height: 40).background(.white))
        #expect(pixel(image, 10, 10)[2] > 200)
        let lone = try bitmap(CanvasElement(node: element("canvasview", ["fill": .string("blue")], [square])).frame(width: 40, height: 40))
        #expect(pixel(lone, 10, 10)[0..<3] == [0, 0, 0])
    }
}
