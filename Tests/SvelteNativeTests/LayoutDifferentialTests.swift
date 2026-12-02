import SwiftUI
import Testing

@testable import SvelteNative

struct LayoutDifferentialTests {
    private struct File: Decodable {
        let version: Int
        let fixtures: Array<Fixture>
    }

    private struct Fixture: Decodable {
        struct Box: Decodable {
            let attrs: [String: JSONValue]
            let width: CGFloat
            let height: CGFloat
        }

        struct Size: Decodable {
            let width: CGFloat
            let height: CGFloat
        }

        struct Child: Decodable {
            let attrs: [String: JSONValue]
            let content: Size?
        }

        struct Frame: Decodable {
            let x: CGFloat
            let y: CGFloat
            let width: CGFloat
            let height: CGFloat

            var rect: CGRect { CGRect(x: x, y: y, width: width, height: height) }
        }

        let name: String
        let category: String
        let container: Box
        let children: Array<Child>
        let frames: Array<Frame>
    }

    private static func fixtures() throws -> Array<Fixture> {
        let url = try #require(Bundle.module.url(forResource: "layout-differential", withExtension: "json", subdirectory: "Fixtures"))
        let file = try JSONDecoder().decode(File.self, from: try Data(contentsOf: url))
        return file.fixtures
    }

    private static func engineFrames(_ fixture: Fixture) -> Array<CGRect> {
        let attributes = fixture.container.attrs
        let container = CSSContainer(attributes, vertical: attributes["direction"]?.string == "vertical")
        let padding = Edges(attributes["padding"])
        let left = padding?.leading?.number.map { CGFloat($0) } ?? 0
        let top = padding?.top?.number.map { CGFloat($0) } ?? 0
        let right = padding?.trailing?.number.map { CGFloat($0) } ?? 0
        let bottom = padding?.bottom?.number.map { CGFloat($0) } ?? 0
        let proposal = ProposedViewSize(width: fixture.container.width - left - right, height: fixture.container.height - top - bottom)
        let boxes = FixedBoxes(
            items: fixture.children.map { CSSItem($0.attrs) },
            contents: fixture.children.map { child in child.content.map { CGSize(width: $0.width, height: $0.height) } })
        let result = CSSEngine.layout(container, boxes, proposal: proposal)
        return result.frames.map { $0.offsetBy(dx: left, dy: top) }
    }

    private static func matches(_ actual: CGRect, _ expected: CGRect) -> Bool {
        abs(actual.minX - expected.minX) <= 0.5 && abs(actual.minY - expected.minY) <= 0.5
            && abs(actual.width - expected.width) <= 0.5 && abs(actual.height - expected.height) <= 0.5
    }

    @Test func matchesChromeFrameForFrameAcrossEveryFixture() throws {
        let fixtures = try Self.fixtures()
        #expect(fixtures.count >= 60)
        #expect(Set(fixtures.map(\.category)) == ["flex", "grid", "lowered"])
        var passed = 0
        for fixture in fixtures {
            let actual = Self.engineFrames(fixture)
            let matched =
                actual.count == fixture.frames.count
                && zip(actual, fixture.frames).allSatisfy { Self.matches($0, $1.rect) }
            if matched { passed += 1 }
            #expect(matched, "\(fixture.name): engine \(actual) against Chrome \(fixture.frames.map(\.rect))")
        }
        print("LAYOUT differential: \(passed) of \(fixtures.count) fixtures match Chrome within 0.5 pt")
    }
}
