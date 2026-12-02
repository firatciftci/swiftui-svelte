import SwiftUI
import Testing

@testable import SvelteNative

struct FixedBoxes: CSSChildren {
    let items: Array<CSSItem>
    let contents: Array<CGSize?>

    init(items: Array<CSSItem>, contents: Array<CGSize?>? = nil) {
        self.items = items
        self.contents = contents ?? Array(repeating: nil, count: items.count)
    }

    var count: Int { items.count }

    func item(_ index: Int) -> CSSItem {
        items[index]
    }

    func measure(_ index: Int, _ proposal: ProposedViewSize) -> CGSize {
        let fixed = items[index]
        let content = contents[index]
        let width: CGFloat =
            if proposal.width == 0 {
                content?.width ?? 0
            } else if case let .points(length) = fixed.width {
                length
            } else {
                content?.width ?? 0
            }
        let height: CGFloat =
            if proposal.height == 0 {
                content?.height ?? 0
            } else if case let .points(length) = fixed.height {
                length
            } else {
                content?.height ?? 0
            }
        return CGSize(width: width, height: height)
    }
}

struct LayoutEngineTests {
    private func sized(_ width: Double, _ height: Double, _ extra: [String: JSONValue] = [:]) -> CSSItem {
        CSSItem(extra.merging(["width": .number(width), "height": .number(height)]) { $1 })
    }

    private func frames(_ attributes: [String: JSONValue], _ width: CGFloat?, _ height: CGFloat?, _ items: Array<CSSItem>) -> Array<CGRect>
    {
        CSSEngine.layout(
            CSSContainer(attributes, vertical: attributes["direction"]?.string == "vertical"),
            FixedBoxes(items: items), proposal: ProposedViewSize(width: width, height: height)
        ).frames
    }

    @Test func parsesLengthsAndGridLines() {
        #expect(CSSLength("50%") == .percent(0.5))
        #expect(CSSLength("120px") == .points(120))
        #expect(CSSLength("12.5") == .points(12.5))
        #expect(CSSLength("auto") == .auto)
        #expect(CSSLength("infinity") == .percent(1))
        #expect(CSSLength("nonsense") == .auto)
        #expect(CSSGridLine(.string("span 2")) == .span(2))
        #expect(CSSGridLine(.number(3)) == .line(3))
        #expect(CSSGridLine(.string("auto")) == .auto)
        #expect(CSSGridLine(.string("span 0")) == .auto)
    }

    @Test func expandsGridTemplates() {
        let mixed = GridTemplate("repeat(2, minmax(0, 1fr)) 100px").expand(inner: nil, gap: 0)
        #expect(mixed.tracks == [.minmax(.points(0), .flex(1)), .minmax(.points(0), .flex(1)), .points(100)])
        let filled = GridTemplate("repeat(auto-fill, minmax(100px, 1fr))").expand(inner: 350, gap: 10)
        #expect(filled.tracks.count == 3)
        let fitted = GridTemplate("repeat(auto-fit, minmax(100px, 1fr))").expand(inner: 350, gap: 10)
        #expect(fitted.collapsible == [0, 1, 2])
        #expect(GridTemplate("repeat(auto-fill, minmax(100px, 1fr))").expand(inner: nil, gap: 0).tracks.count == 1)
    }

    @Test func placesRowChildrenWithGaps() {
        let attributes: [String: JSONValue] = ["css": .bool(true), "direction": .string("horizontal"), "spacing": .number(10)]
        let result = frames(attributes, 300, 100, [sized(50, 20), sized(40, 20), sized(30, 20)])
        #expect(
            result == [
                CGRect(x: 0, y: 0, width: 50, height: 20), CGRect(x: 60, y: 0, width: 40, height: 20),
                CGRect(x: 110, y: 0, width: 30, height: 20),
            ])
    }

    @Test func sharesFreeSpaceByGrowFactor() {
        let attributes: [String: JSONValue] = ["css": .bool(true), "direction": .string("horizontal"), "spacing": .number(10)]
        let items = [sized(50, 20, ["grow": .number(1)]), sized(40, 20, ["grow": .number(1)]), sized(30, 20, ["grow": .number(2)])]
        let result = frames(attributes, 300, 100, items)
        #expect(result.map(\.width) == [90, 80, 110])
        #expect(result.map(\.minX) == [0, 100, 190])
    }

    @Test func shrinksToTheContainerAndHonorsMinimumContent() {
        let attributes: [String: JSONValue] = ["css": .bool(true), "direction": .string("horizontal")]
        let shrunk = CSSEngine.layout(
            CSSContainer(attributes, vertical: false),
            FixedBoxes(items: [sized(80, 20), sized(80, 20)]), proposal: ProposedViewSize(width: 100, height: 40)
        ).frames
        #expect(shrunk.map(\.width) == [50, 50])
        let pinned = CSSEngine.layout(
            CSSContainer(attributes, vertical: false),
            FixedBoxes(items: [sized(80, 20), sized(80, 20)], contents: [CGSize(width: 70, height: 20), nil]),
            proposal: ProposedViewSize(width: 100, height: 40)
        ).frames
        #expect(pinned.map(\.width) == [70, 30])
    }

    @Test func centersAndEndsByJustifyContent() {
        let centered = frames(
            ["css": .bool(true), "direction": .string("horizontal"), "justify": .string("center")], 200, 40, [sized(50, 20)])
        #expect(centered.map(\.minX) == [75])
        let spaced = frames(
            ["css": .bool(true), "direction": .string("horizontal"), "justify": .string("between")], 200, 40,
            [sized(50, 20), sized(50, 20), sized(50, 20)])
        #expect(spaced.map(\.minX) == [0, 75, 150])
        let ended = frames(["css": .bool(true), "direction": .string("horizontal"), "justify": .string("end")], 200, 40, [sized(50, 20)])
        #expect(ended.map(\.minX) == [150])
    }

    @Test func givesAutoMarginsTheFreeSpace() {
        let leadingAuto = sized(50, 20, ["margin": .object(["leading": .string("auto")])])
        let result = frames(["css": .bool(true), "direction": .string("horizontal")], 200, 40, [leadingAuto, sized(50, 20)])
        #expect(result.map(\.minX) == [100, 150])
    }

    @Test func reversesTheMainAxis() {
        let result = frames(
            ["css": .bool(true), "direction": .string("vertical"), "reverse": .bool(true)], 30, 100, [sized(30, 10), sized(30, 20)])
        #expect(result.map(\.minY) == [90, 70])
    }

    @Test func wrapsLinesAndDistributesTheCrossSpace() {
        let attributes: [String: JSONValue] = ["css": .bool(true), "direction": .string("horizontal"), "wrap": .string("wrap")]
        let result = frames(attributes, 100, 200, [sized(60, 20), sized(60, 20), sized(60, 20)])
        #expect(result.map(\.minX) == [0, 0, 0])
        let expected: Array<CGFloat> = [0, 200.0 / 3, 400.0 / 3]
        #expect(zip(result.map(\.minY), expected).allSatisfy { abs($0 - $1) < 0.01 })
    }

    @Test func placesGridItemsInFractionalTracks() {
        let attributes: [String: JSONValue] = ["css": .bool(true), "grid": .bool(true), "gridcolumns": .string("1fr 2fr")]
        let result = frames(
            attributes, 300, 100, [CSSItem(["height": .number(20)]), CSSItem(["height": .number(20), "gridcolumnstart": .string("2")])])
        #expect(result[0] == CGRect(x: 0, y: 0, width: 100, height: 20))
        #expect(result[1] == CGRect(x: 100, y: 0, width: 200, height: 20))
    }
}
