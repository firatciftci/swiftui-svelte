import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
final class AlignmentGuideTests {
    private var ids = 0

    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        ids += 1
        let node = Node(id: ids, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func bar(_ color: String, _ width: Double, guide: JSONValue? = nil) -> Node {
        var attributes: [String: JSONValue] = ["fill": .string(color), "width": .number(width), "height": .number(10)]
        if let guide { attributes["alignmentguide"] = guide }
        return element("rectangle", attributes)
    }

    private func leftEdges(of node: Node) throws -> Array<Int> {
        let renderer = ImageRenderer(content: AnyView(NodeShape.view(of: node)).frame(width: 200, alignment: .leading).background(.white))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var data = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: &data, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        return stride(from: 5, to: image.height, by: 10).map { y in
            (0..<image.width).first { x in
                let offset = (y * image.width + x) * 4
                return data[offset + 2] > 200 && data[offset] < 100
            } ?? -1
        }
    }

    private func form(_ guide: JSONValue?, alignment: String = "--value") -> Node {
        element(
            "vstack", ["alignment": .string(alignment), "spacing": .number(0)],
            [
                element("hstack", ["spacing": .number(0)], [bar("red", 20), bar("blue", 30, guide: guide)]),
                element("hstack", ["spacing": .number(0)], [bar("red", 70), bar("blue", 50, guide: guide)]),
                bar("blue", 40),
            ])
    }

    @Test func namesTheSameAlignmentForTheSameCustomName() {
        let value = Styles.horizontalAlignment("--value")
        #expect(Styles.horizontalAlignment("--value") == value)
        #expect(Styles.horizontalAlignment("--value") != Styles.horizontalAlignment("--label"))
        #expect(Styles.horizontalAlignment("--value") != .center)
        let row = Styles.verticalAlignment("--value")
        #expect(Styles.verticalAlignment("--value") == row)
        #expect(Styles.verticalAlignment("--value") != .center)
        #expect(
            Styles.alignment("--value")
                == Alignment(horizontal: Styles.horizontalAlignment("--value"), vertical: Styles.verticalAlignment("--value")))
        #expect(Styles.horizontalAlignment("leading") == .leading)
    }

    @Test func readsAGuideOrAnArrayOfGuides() throws {
        let label = try #require(AlignmentGuides(.object(["id": .string("--label"), "at": .string("trailing")])))
        #expect(
            label.guides == [
                AlignmentGuides.Guide(horizontal: Styles.horizontalAlignment("--label"), vertical: nil, at: .named("trailing"))
            ])
        let indent = try #require(AlignmentGuides(.object(["id": .string("leading"), "at": .number(-16)])))
        #expect(indent.guides == [AlignmentGuides.Guide(horizontal: .leading, vertical: nil, at: .points(-16))])
        let both = try #require(
            AlignmentGuides(
                .array([
                    .object(["id": .string("--pin"), "at": .string("center")]),
                    .object(["id": .string("top"), "at": .string("firstTextBaseline")]),
                ])))
        #expect(
            both.guides == [
                AlignmentGuides.Guide(
                    horizontal: Styles.horizontalAlignment("--pin"), vertical: Styles.verticalAlignment("--pin"), at: .named("center")),
                AlignmentGuides.Guide(horizontal: nil, vertical: .top, at: .named("firstTextBaseline")),
            ])
    }

    @Test func rejectsAGuideItCantPlace() {
        #expect(AlignmentGuides(nil) == nil)
        #expect(AlignmentGuides(.string("--label")) == nil)
        #expect(AlignmentGuides(.array([])) == nil)
        #expect(AlignmentGuides(.object(["id": .string("--label")])) == nil)
        #expect(AlignmentGuides(.object(["id": .string("label"), "at": .string("leading")])) == nil)
        #expect(AlignmentGuides(.object(["id": .string("top"), "at": .string("leading")])) == nil)
        #expect(AlignmentGuides(.object(["id": .string("--label"), "at": .string("middle")])) == nil)
        #expect(AlignmentGuides(.object(["id": .string("--label"), "at": .number(4), "axis": .string("x")])) == nil)
        let five = JSONValue.array(Array(repeating: .object(["id": .string("leading"), "at": .number(4)]), count: 5))
        #expect(AlignmentGuides(five) == nil)
    }

    @Test func linesUpTheValuesOfRowsWithLabelsOfDifferentWidths() throws {
        let aligned = try leftEdges(of: form(.object(["id": .string("--value"), "at": .string("leading")])))
        #expect(aligned.count == 3)
        #expect(aligned[0] == aligned[1])
        #expect(aligned[1] == aligned[2])
        #expect(aligned[0] > 0)
        let unaligned = try leftEdges(of: form(nil, alignment: "leading"))
        #expect(unaligned[0] != unaligned[1])
    }

    @Test func movesABuiltInGuideByPoints() throws {
        let indented = element(
            "vstack", ["alignment": .string("leading"), "spacing": .number(0)],
            [bar("blue", 30), bar("blue", 30, guide: .object(["id": .string("leading"), "at": .number(-16)]))])
        let edges = try leftEdges(of: indented)
        #expect(edges[1] - edges[0] == 16)
    }
}
