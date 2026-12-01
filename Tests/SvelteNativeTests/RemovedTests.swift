import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
final class RemovedTests {
    private var ids = 0

    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        ids += 1
        let node = Node(id: ids, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func bar(_ color: String, _ attributes: [String: JSONValue] = [:]) -> Node {
        element("rectangle", attributes.merging(["fill": .string(color), "width": .number(10), "height": .number(10)]) { $1 })
    }

    private func firstGreenRow(_ middle: [String: JSONValue]) throws -> Int? {
        let stack = element("vstack", ["spacing": .number(8)], [bar("red"), bar("blue", middle), bar("green")])
        let content = AnyView(NodeShape.view(of: stack)).frame(width: 10, height: 100, alignment: .topLeading).background(.white)
        let renderer = ImageRenderer(content: content)
        renderer.scale = 1
        let pixels = try Pixels(renderer)
        return (0..<pixels.height).first { row in
            let pixel = pixels.pixel(5, row)
            return pixel[1] > 100 && pixel[0] < 100 && pixel[2] < 100
        }
    }

    @Test func takesARemovedElementOutOfTheLayout() throws {
        #expect(try firstGreenRow([:]) == 36)
        #expect(try firstGreenRow(["hidden": .bool(true)]) == 36)
        #expect(try firstGreenRow(["removed": .bool(true)]) == 18)
        #expect(try firstGreenRow(["removed": .bool(false)]) == 36)
    }
}
