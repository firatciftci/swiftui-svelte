import Foundation
import Testing

@testable import SvelteNative

@MainActor
struct InteractionFixesTests {
    private func tab(_ id: Int, value: JSONValue? = nil) -> Node {
        let node = Node(id: id, kind: .element, name: "sn-tab", text: "")
        if let value { node.setOwnAttributes(["value": value]) }
        return node
    }

    @Test func keepsTheSameTabSelectedWhenATabIsInsertedBeforeIt() {
        let tabs = [tab(9), tab(4), tab(5), tab(6)]
        #expect(Tabs.position(of: .number(1), from: [4, 5, 6], to: [9, 4, 5, 6], in: tabs) == 2)
        #expect(Tabs.position(of: .number(0), from: [4, 5, 6], to: [5, 6], in: Array(tabs.dropFirst(2))) == nil)
        #expect(Tabs.position(of: .number(2), from: [4, 5, 6], to: [4, 5, 6, 9], in: [tab(4), tab(5), tab(6), tab(9)]) == nil)
    }

    @Test func leavesASelectionByValueAlone() {
        let tabs = [tab(9), tab(4, value: "inbox")]
        #expect(Tabs.position(of: .number(0), from: [4], to: [9, 4], in: tabs) == nil)
        #expect(Tabs.position(of: .string("inbox"), from: [4], to: [9, 4], in: tabs) == nil)
        #expect(Tabs.position(of: nil, from: [4], to: [9, 4], in: tabs) == nil)
    }

    @Test func sendsTheFirstEventAtOnceAndTheLastOneAfterTheInterval() async throws {
        let clock = ManualClock()
        let throttle = EventThrottle(interval: .milliseconds(100), clock: clock)
        var sent: Array<JSONValue> = []
        for offset in 0..<5 { throttle.send(.number(Double(offset))) { sent.append($0) } }
        #expect(sent == [.number(0)])
        try await eventually { clock.sleepers == 1 }
        clock.advance(by: .milliseconds(99))
        #expect(clock.sleepers == 1)
        clock.advance(by: .milliseconds(1))
        try await eventually { sent.count == 2 }
        #expect(sent == [.number(0), .number(4)])
        clock.advance(by: .milliseconds(100))
        throttle.send(.number(5)) { sent.append($0) }
        throttle.send(.number(6)) { sent.append($0) }
        #expect(sent == [.number(0), .number(4), .number(5)])
        try await eventually { clock.sleepers == 1 }
        clock.advance(by: .milliseconds(100))
        try await eventually { sent.count == 4 }
        #expect(sent.last == .number(6))
    }

    @Test func dropsTheLatestEventWhenCanceled() async throws {
        let clock = ManualClock()
        let throttle = EventThrottle(interval: .milliseconds(50), clock: clock)
        var sent: Array<JSONValue> = []
        throttle.send(.number(0)) { sent.append($0) }
        throttle.send(.number(1)) { sent.append($0) }
        try await eventually { clock.sleepers == 1 }
        throttle.cancel()
        try await eventually { clock.sleepers == 0 }
        clock.advance(by: .seconds(1))
        throttle.send(.number(2)) { sent.append($0) }
        #expect(sent == [.number(0), .number(2)])
    }

    @Test func sendsNoEventWhenSwiftUIWritesBackTheSameValue() throws {
        let runtime = try runtime(
            mountScript + """
                let events = 0;
                globalThis.__svelteDispatch = (id, type, payload) => {
                  attr(id, type, payload);
                  attr(id, "events", ++events);
                };
                """)
        let node = try #require(runtime.store.node(2))
        runtime.edit(node, "presented", to: .bool(true), event: "presentedchange")
        runtime.settle()
        #expect(node.attributes["events"] == .number(1))
        runtime.deferInput(node.id, "ap")
        runtime.edit(node, "presented", to: .bool(true), event: "presentedchange")
        runtime.settle()
        #expect(node.attributes["events"] == .number(1))
        #expect(node.attributes["input"] == nil)
    }

    @Test func namesEachTokenIdThatIsUsedTwice() {
        let tokens: JSONValue = .array([
            .string("Fruit"), .object(["label": .string("Fruit")]), .object(["id": .string("v"), "label": .string("Vegetable")]),
            .object(["id": .string("v"), "label": .string("Veggie")]), .string("Fruit"),
        ])
        #expect(SearchToken.duplicates(tokens) == ["Fruit", "v"])
        #expect(SearchToken.tokens(tokens).map(\.label) == ["Fruit", "Vegetable"])
        #expect(SearchToken.problems(in: ["suggestedtokens": tokens]).count == 2)
        #expect(SearchToken.problems(in: ["tokens": .array([.string("A"), .string("B")])]).isEmpty)
    }
}
