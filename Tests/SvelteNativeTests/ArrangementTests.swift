import SwiftUI
import Testing

@testable import SvelteNative

private func batch(_ tokens: Array<Any>) -> String {
    let data = (try? JSONSerialization.data(withJSONObject: tokens)) ?? Data()
    return String(bytes: data, encoding: .utf8) ?? ""
}

struct ArrangementTests {
    @Test func readsTheVariantAndEachPartsOptions() {
        #expect(Arrangement.isOverlay(.string("overlay")))
        #expect(!Arrangement.isOverlay(.string("split")))
        #expect(!Arrangement.isOverlay(nil))
        #expect(Arrangement.fixedSize(.bool(true)).map { [$0.horizontal, $0.vertical] } == [true, true])
        #expect(Arrangement.fixedSize(.string("horizontal")).map { [$0.horizontal, $0.vertical] } == [true, false])
        #expect(Arrangement.fixedSize(.string("vertical")).map { [$0.horizontal, $0.vertical] } == [false, true])
        #expect(Arrangement.fixedSize(.bool(false)) == nil)
        #expect(Arrangement.overlayEdge(.string("trailing")) == .trailing)
        #expect(Arrangement.overlayEdge(.string("top")) == .top)
        #expect(Arrangement.overlayEdge(.string("middle")) == nil)
    }

    @Test func fallsBackToAStackThatFollowsTheSizeClass() {
        #expect(Arrangement.fallbackAxis(axes: [.horizontal, .vertical], horizontalSizeClass: .regular) == .horizontal)
        #expect(Arrangement.fallbackAxis(axes: [.horizontal, .vertical], horizontalSizeClass: .compact) == .vertical)
        #expect(Arrangement.fallbackAxis(axes: [.horizontal, .vertical], horizontalSizeClass: nil) == .vertical)
        #expect(Arrangement.fallbackAxis(axes: .horizontal, horizontalSizeClass: .compact) == .horizontal)
        #expect(Arrangement.fallbackAxis(axes: .vertical, horizontalSizeClass: .regular) == .vertical)
    }

    @Test func readsTheSplitDirectionFromWhereThePartsLandedEvenInsideANavigationStack() {
        let top = CGRect(x: 0, y: 0, width: 300, height: 200)
        let bottom = CGRect(x: 0, y: 200, width: 300, height: 100)
        let right = CGRect(x: 300, y: 0, width: 100, height: 200)
        #expect(Arrangement.axis(between: top, and: bottom) == .vertical)
        #expect(Arrangement.axis(between: bottom, and: top) == .vertical)
        #expect(Arrangement.axis(between: top, and: right) == .horizontal)
        #expect(Arrangement.axis(between: top, and: top) == nil)
        #expect(Arrangement.axis(between: top, and: top.insetBy(dx: 20, dy: 20)) == nil)
        #expect(Arrangement.axis(between: top, and: nil) == nil)
        #expect(Arrangement.axis(between: top, and: .zero) == nil)
        #expect(Arrangement.axis(between: top, and: CGRect(x: 0, y: 199.5, width: 300, height: 100)) == .vertical)
    }

    @Test func reportsTheLayerAndTheSplitDirection() {
        #expect(Arrangement.payload(zIndex: 1, axis: .horizontal) == .object(["zindex": .number(1), "axis": .string("horizontal")]))
        #expect(Arrangement.payload(zIndex: 0, axis: nil) == .object(["zindex": .number(0), "axis": .null]))
    }

    @Test func warnsAboutContainersThatSwiftUIRulesOut() throws {
        let store = NodeStore()
        store.apply(
            batch([
                0, 1, NodeStore.protocolVersion, 0, 7, "div", 7, "ios:arrangement", 7, "primary", 7, "sn-stack", 7, "sn:column",
                1, 1, 0, 2, 0, 0, 1, 3, 1, 0, 1, 4, 2, 0, 1, 5, 3, 0, 0,
                1, 1, 0, 6, 4, 0, 1, 7, 1, 0, 1, 8, 2, 0, 1, 9, 4, 0, 0,
            ]))
        let nested = try #require(store.node(3))
        #expect(Arrangement.problems(of: nested, in: store).count == 1)
        let scroller = try #require((0..<10).compactMap(store.node).first { $0.name == "div" })
        scroller.setOwnAttribute("boxstyle", .array([.number(5), .number(3)]))
        let problems = Arrangement.problems(of: nested, in: store)
        #expect(problems.count == 2)
        #expect(problems.first?.contains("inside a scrolling <div>") == true)
        #expect(problems.last?.contains("contains a <sn-stack>") == true)
        #expect(Arrangement.problems(of: try #require(store.node(7)), in: store).isEmpty)
    }
}
