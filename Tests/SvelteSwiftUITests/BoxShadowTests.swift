import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct BoxShadowTests {
    private let rect = CGRect(x: 0, y: 0, width: 100, height: 50)

    @Test func readsOneLayerOrAListOfLayers() {
        let one = Effects.boxShadows(.object(["y": .number(4), "blur": .number(8), "color": .string("red")]))
        #expect(one == [Effects.BoxShadow(color: .red, x: 0, y: 4, blur: 8, spread: 0, isInset: false)])
        let list = Effects.boxShadows(
            .array([
                .object(["inset": .bool(true), "spread": .number(2)]),
                .object(["x": .number(-1), "blur": .number(-3), "spread": .number(-2)]),
            ]))
        #expect(
            list == [
                Effects.BoxShadow(color: nil, x: 0, y: 0, blur: 0, spread: 2, isInset: true),
                Effects.BoxShadow(color: nil, x: -1, y: 0, blur: 0, spread: -2, isInset: false),
            ])
        #expect(Effects.boxShadows(.bool(false)).isEmpty)
        #expect(Effects.boxShadows(.number(4)).isEmpty)
        #expect(Effects.boxShadows(nil).isEmpty)
    }

    @Test func spreadsTheCornersAsCSSDoes() {
        #expect(Effects.BoxShape.spread(radius: 8, by: 4) == 12)
        #expect(Effects.BoxShape.spread(radius: 0, by: 4) == 0)
        #expect(Effects.BoxShape.spread(radius: 8, by: -10) == 0)
        #expect(abs(Effects.BoxShape.spread(radius: 2, by: 4) - 5.5) < 0.001)
        let rounded = Effects.BoxShape(["radius": .number(8)])
        #expect(rounded.path(in: rect, spread: 4).boundingRect == rect.insetBy(dx: -4, dy: -4))
        #expect(!rounded.path(in: rect, spread: 4).contains(CGPoint(x: -3.5, y: -3.5)))
        #expect(Effects.BoxShape([:]).path(in: rect, spread: 4).contains(CGPoint(x: -3.5, y: -3.5)))
        let circle = Effects.BoxShape(["clipshape": .string("circle"), "radius": .number(8)])
        #expect(circle.path(in: rect, spread: 5).boundingRect == CGRect(x: 20, y: -5, width: 60, height: 60))
        let corners = Effects.BoxShape(["clipshape": .object(["topLeading": .number(10)])])
        #expect(!corners.path(in: rect, spread: 2).contains(CGPoint(x: -1.5, y: -1.5)))
        #expect(corners.path(in: rect, spread: 2).contains(CGPoint(x: 101.5, y: -1.5)))
        #expect(rounded.path(in: rect, spread: -30).isEmpty)
    }

    private func alpha(
        _ attributes: [String: JSONValue], at points: Array<CGPoint>, red: Bool = false
    ) throws -> Array<Double> {
        let node = Node(id: 1, kind: .element, name: "vstack", text: "")
        node.setOwnAttributes(attributes.merging(["width": .number(100), "height": .number(100)]) { $1 })
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: node)).padding(50))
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
            return Double(pixels[offset + (red ? 0 : 3)]) / 255
        }
    }

    @Test func drawsSpreadOutsideTheBoxAndNotUnderIt() throws {
        let values = try alpha(
            ["boxshadow": .object(["spread": .number(10), "color": .string("#ff0000")])],
            at: [CGPoint(x: 45, y: 100), CGPoint(x: 35, y: 100), CGPoint(x: 100, y: 100), CGPoint(x: 155, y: 100)])
        #expect(values == [1, 0, 0, 1])
    }

    @Test func offsetsEachLayerAndStacksTheFirstOnTop() throws {
        let layers: JSONValue = .array([
            .object(["x": .number(20), "color": .string("#ff0000")]),
            .object(["x": .number(20), "y": .number(20), "color": .string("#0000ff")]),
        ])
        let opacity = try alpha(["boxshadow": layers], at: [CGPoint(x: 165, y: 60), CGPoint(x: 165, y: 140), CGPoint(x: 100, y: 160)])
        #expect(opacity == [1, 1, 1])
        let red = try alpha(["boxshadow": layers], at: [CGPoint(x: 165, y: 100), CGPoint(x: 100, y: 160)], red: true)
        #expect(red == [1, 0])
    }

    @Test func blursByHalfTheBlurAsAStandardDeviationLikeCSS() throws {
        let points = (0..<40).map { CGPoint(x: 150 + Double($0), y: 100) }
        let values = try alpha(["boxshadow": .object(["blur": .number(20), "color": .string("#000000")])], at: points)
        let edge = try #require(values.first)
        #expect(abs(edge - 0.5) < 0.06)
        let sigma = try #require(values.firstIndex { $0 < 0.1587 })
        #expect((9...11).contains(sigma))
    }

    @Test func drawsInsetLayersInsideTheShapeAboveTheBackground() throws {
        let attributes: [String: JSONValue] = [
            "background": .string("#00ff00"),
            "boxshadow": .object(["inset": .bool(true), "spread": .number(10), "color": .string("#ff0000")]),
            "radius": .number(20),
        ]
        let red = try alpha(
            attributes, at: [CGPoint(x: 55, y: 100), CGPoint(x: 65, y: 100), CGPoint(x: 100, y: 100)], red: true)
        #expect(red == [1, 0, 0])
        let opacity = try alpha(attributes, at: [CGPoint(x: 51, y: 51), CGPoint(x: 45, y: 100), CGPoint(x: 100, y: 100)])
        #expect(opacity == [0, 0, 1])
    }
}
