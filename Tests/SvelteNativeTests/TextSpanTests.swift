import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
struct TextSpanTests {
    private func element(_ name: String, id: Int = 0, listens: Array<String> = [], _ children: Array<Node>) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        if !listens.isEmpty { node.setOwnAttributes(["listens": .array(listens.map { .string($0) })]) }
        node.children = children
        return node
    }

    private func text(_ value: String) -> Node {
        Node(id: 0, kind: .text, name: "", text: value)
    }

    private var paragraph: Node {
        element(
            "span",
            [
                text("Read "),
                element("span", id: 5, listens: ["tap"], [text("the "), element("b", id: 7, listens: ["hover"], [text("docs")])]),
                text(" now"),
            ])
    }

    @Test func tagsTheRunsOfSpansThatListen() {
        let string = Styles.attributedString(paragraph, dynamicTypeSize: .large)
        let runs = string.runs[SpanTapKey.self, SpanHoverKey.self].map { tap, hover, range in
            "\(String(string[range].characters))|\(tap.map(String.init) ?? "-")|\(hover.map(String.init) ?? "-")"
        }
        #expect(runs == ["Read |-|-", "the |5|-", "docs|5|7", " now|-|-"])
        let plain = Styles.attributedString(
            element("span", [text("Read "), element("span", id: 5, [text("docs")])]), dynamicTypeSize: .large)
        #expect(plain.runs[SpanTapKey.self].allSatisfy { $0.0 == nil })
    }

    @Test func listsTheSpansThatListen() {
        let spans = Styles.interactiveSpans(paragraph.children)
        #expect(
            spans == [
                InteractiveSpan(id: 5, label: "the docs", taps: true, hovers: false),
                InteractiveSpan(id: 7, label: "docs", taps: false, hovers: true),
            ])
        #expect(Styles.interactiveSpans([text("plain")]).isEmpty)
    }

    @Test func recordsTheRectOfEachSpanOnEachLine() throws {
        let geometry = SpanGeometry()
        let wrapping = element(
            "span",
            [text("One two "), element("span", id: 9, listens: ["tap"], [text("three four five six")]), text(" seven")])
        let view = Styles.spanText(Styles.attributedString(wrapping, dynamicTypeSize: .large))
            .font(.system(size: 20))
            .frame(width: 150, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
            .textRenderer(TextDrawing(geometry: geometry))
        let renderer = ImageRenderer(content: view)
        renderer.scale = 1
        _ = try #require(renderer.cgImage)
        let rects = geometry.rects(of: 9, \.tap)
        #expect(rects.count == 2)
        let first = try #require(rects.first)
        #expect(first.minX > 30)
        #expect(rects[1].minY >= first.maxY - 1)
        #expect(geometry.hit(CGPoint(x: first.midX, y: first.midY), \.tap) == 9)
        #expect(geometry.hit(CGPoint(x: 2, y: first.midY), \.tap) == nil)
    }

    @Test func reportsWindowRectsWithTheLocationInTheSpan() {
        let payload = SpanGeometry.payload(
            location: CGPoint(x: 12, y: 28),
            rects: [CGRect(x: 10, y: 0, width: 40, height: 20), CGRect(x: 0, y: 20, width: 30, height: 20)],
            origin: CGPoint(x: 100, y: 200))
        #expect(
            payload
                == [
                    "x": .number(12), "y": .number(28), "client": ["x": .number(112), "y": .number(228)],
                    "rect": ["x": .number(100), "y": .number(200), "width": .number(50), "height": .number(40)],
                    "rects": [
                        ["x": .number(110), "y": .number(200), "width": .number(40), "height": .number(20)],
                        ["x": .number(100), "y": .number(220), "width": .number(30), "height": .number(20)],
                    ],
                ])
    }

    @Test func reportsHoversInTheShapeOfAnElementHover() {
        let rects = [CGRect(x: 10, y: 0, width: 40, height: 20)]
        #expect(
            SpanGeometry.hoverPayload(phase: "enter", location: CGPoint(x: 13, y: 4), rects: rects, origin: CGPoint(x: 1, y: 2))
                == [
                    "phase": .string("enter"), "location": ["x": .number(3), "y": .number(4)],
                    "client": ["x": .number(14), "y": .number(6)],
                    "rect": ["x": .number(11), "y": .number(2), "width": .number(40), "height": .number(20)],
                    "rects": [["x": .number(11), "y": .number(2), "width": .number(40), "height": .number(20)]],
                ])
        #expect(SpanGeometry.hoverPayload(phase: "exit", location: nil, rects: [], origin: .zero) == ["phase": .string("exit")])
    }

    @Test func turnsPointerMovesIntoSpanHoverPhases() {
        #expect(SpanEvents.hoverPhases(from: nil, to: 7).map { "\($0.id) \($0.phase)" } == ["7 enter"])
        #expect(SpanEvents.hoverPhases(from: 7, to: 7).map { "\($0.id) \($0.phase)" } == ["7 move"])
        #expect(SpanEvents.hoverPhases(from: 7, to: 8).map { "\($0.id) \($0.phase)" } == ["7 exit", "8 enter"])
        #expect(SpanEvents.hoverPhases(from: 7, to: nil).map { "\($0.id) \($0.phase)" } == ["7 exit"])
        #expect(SpanEvents.hoverPhases(from: nil, to: nil).isEmpty)
    }
}
