import SwiftUI
import Testing

@testable import SvelteNative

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
        let pixels = try Pixels(renderer)
        return points.map { point in
            let pixel = pixels.pixel(Int(point.x), Int(point.y))
            return pixel[0] > 200 && pixel[1] < 60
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

    @Test func hidesADrawingWithoutAnAccessibleNameAndLabelsANamedOne() {
        let phosphor: [String: JSONValue] = ["role": "img", "viewBox": "0 0 256 256", "fill": "currentColor"]
        #expect(Vector.label(phosphor, title: nil, in: []) == nil)
        #expect(Vector.label([:], title: nil, in: []) == nil)
        #expect(Vector.label(["aria-label": " "], title: "\n", in: []) == nil)
        #expect(Vector.label(phosphor.merging(["aria-label": "Favorite"]) { $1 }, title: nil, in: []) == "Favorite")
        #expect(Vector.label(phosphor, title: " Notifications ", in: []) == "Notifications")
        #expect(Vector.label(["aria-label": "Favorite"], title: "Heart", in: []) == "Favorite")
        #expect(Vector.label(["aria-label": "Favorite", "aria-hidden": "true"], title: nil, in: []) == nil)
    }

    @Test func keepsAnUnnamedDrawingThatPeopleCanActOnExposed() {
        #expect(Vector.isInteractive(element("svg", 1, ["listens": ["tap"]], [])))
        #expect(Vector.isInteractive(element("svg", 1, ["role": "img", "listens": ["pointer"]], [])))
        #expect(Vector.isInteractive(element("svg", 1, ["listens": ["keypress"]], [])))
        #expect(Vector.isInteractive(element("svg", 1, [:], [element("sn-actions", 2, [:], [element("button", 3, [:], [])])])))
        #expect(Vector.isInteractive(element("svg", 1, ["role": "button"], [])))
        #expect(!Vector.isInteractive(element("svg", 1, ["role": "img", "viewBox": "0 0 256 256"], [])))
        #expect(!Vector.isInteractive(element("svg", 1, ["role": "heading"], [])))
        #expect(!Vector.isInteractive(element("svg", 1, ["listens": ["resize"]], [])))
        #expect(!Vector.isInteractive(element("svg", 1, [:], [])))
        #expect(!Vector.isInteractive(element("svg", 1, ["listens": ["tap"], "aria-hidden": "true"], [])))
    }

    @Test func readsTheNameOfADrawingFromTheElementsItIsLabelledBy() {
        let caption = element("p", 2, ["id": "caption"], [Node(id: 3, kind: .text, name: "", text: "Weekly  visits")])
        let unit = element("span", 4, ["id": "unit"], [Node(id: 5, kind: .text, name: "", text: "per day")])
        let root = element("sn:column", 1, [:], [caption, unit])
        let labelledBy: [String: JSONValue] = ["aria-labelledby": "caption unit", "aria-label": "Chart"]
        #expect(Vector.label(labelledBy, title: "Title", in: [root]) == "Weekly visits per day")
        #expect(Vector.label(["aria-labelledby": "missing", "aria-label": "Chart"], title: nil, in: [root]) == "Chart")
        #expect(Vector.label(["aria-labelledby": "missing"], title: nil, in: [root]) == nil)
    }
}
