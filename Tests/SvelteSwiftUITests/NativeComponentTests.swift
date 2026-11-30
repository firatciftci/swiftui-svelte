import Foundation
import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct NativeComponentTests {
    @Test func hidesOwnedAttributesAndEventsFromTheModifierChain() {
        let node = Node(id: 1, kind: .element, name: "probe", text: "")
        node.owned = ["color", "hover"]
        node.setOwnAttributes([
            "color": .string("red"), "padding": .number(8), "listens": .array([.string("hover"), .string("tap")]),
        ])
        #expect(node.attributes["color"] == nil)
        #expect(node.attributes["padding"] == .number(8))
        #expect(node.attributes["listens"] == .array([.string("tap")]))
        #expect(!node.listens(to: "hover"))
        #expect(node.listens(to: "tap"))
    }

    @Test func keepsEveryAttributeAndEventForTheNativeComponent() {
        let node = Node(id: 1, kind: .element, name: "probe", text: "")
        node.owned = ["color", "hover"]
        node.setOwnAttributes(["color": .string("red"), "listens": .array([.string("hover")])])
        #expect(node.nativeAttributes["color"] == .string("red"))
        #expect(node.nativeAttributes["listens"] == .array([.string("hover")]))
    }

    @Test func tellsBuiltInElementNamesFromNativeComponentNames() throws {
        for name in ["toggle", "txt", "sheet", "overlay", "textfield", "vstack", "label", "header"] {
            #expect(NodeShape.isBuiltIn(name), "\(name)")
        }
        for name in ["mapview", "probe", "chart"] { #expect(!NodeShape.isBuiltIn(name), "\(name)") }
        let known = try String(
            contentsOf: URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../src/known.ts"), encoding: .utf8)
        let start = try #require(known.range(of: "export const elements"))
        let end = try #require(known.range(of: "export const modifierValues"))
        let vocabulary = known[start.upperBound..<end.lowerBound].matches(of: /\n  "?([a-z0-9]+)"?: \[/).map { String($0.output.1) }
        #expect(vocabulary.count > 70)
        let missing = vocabulary.filter { !NodeShape.isBuiltIn($0) }
        #expect(missing.isEmpty, "\(missing)")
    }

    @Test func declaresOwnedNamesFromItsAttributesAndEvents() {
        let component = NativeComponent("probe", attributes: ["color"], events: [Event("hover")]) { _ in EmptyView() }
        #expect(component.owned == ["color", "hover"])
    }

    private struct Bar: Decodable, Equatable {
        let x: String
        let y: Double
    }

    private func chart() -> Node {
        let chart = Node(id: 1, kind: .element, name: "chart", text: "")
        let bar = Node(id: 2, kind: .element, name: "barmark", text: "")
        bar.setOwnAttributes(["x": "Jan", "y": 3, "color": "teal"])
        let rule = Node(id: 4, kind: .element, name: "rulemark", text: "")
        rule.setOwnAttributes(["y": "high"])
        chart.children = [bar, Node(id: 3, kind: .text, name: "", text: "  "), rule]
        return chart
    }

    @Test func readsItsChildElementsAndDecodesTheirAttributes() throws {
        let runtime = try runtime("")
        let elements = NativeElement(node: chart(), runtime: runtime).elements
        #expect(elements.map(\.name) == ["barmark", "rulemark"])
        #expect(elements.map(\.id) == [2, 4])
        #expect(try elements[0].decode(Bar.self) == Bar(x: "Jan", y: 3))
        #expect(throws: DecodingError.self) { try elements[1].decode(Bar.self) }
    }

    @Test func knowsWhichEventsTheAppListensTo() throws {
        let node = chart()
        node.setOwnAttributes(["listens": ["xselectionchange", "tap"]])
        node.owned = ["xselectionchange"]
        let element = NativeElement(node: node, runtime: try runtime(""))
        #expect(element.listens(to: "xselectionchange"))
        #expect(element.listens(to: "tap"))
        #expect(!element.listens(to: "sectorselectionchange"))
        #expect(!node.listens(to: "xselectionchange"))
    }

    @Test func reportsAttributesThatDontDecodeAsDevelopmentWarnings() async throws {
        let runtime = try runtime("")
        let element = NativeElement(node: chart().children[2], runtime: runtime)
        do {
            _ = try element.decode(Bar.self)
        } catch {
            element.report(error)
        }
        element.warn("<rulemark> only draws inside a <chart>.")
        try await eventually {
            runtime.diagnostics.map(\.message) == [
                "<rulemark> needs the x attribute.", "<rulemark> only draws inside a <chart>.",
            ]
        }
        #expect(runtime.diagnostics.first?.attribute == "x")
        #expect(runtime.diagnostics.allSatisfy { $0.element == "rulemark" })
    }

    @Test func readsColorsAndStyles() throws {
        let runtime = try runtime("")
        let element = NativeElement(node: chart().children[0], runtime: runtime)
        #expect(element.style("color") != nil)
        #expect(element.style("x") == nil)
        #expect(element.style("missing") == nil)
        #expect(NativeElement.style(.string("#ff8800")) != nil)
        #expect(NativeElement.style(.string("blue.gradient")) != nil)
        #expect(NativeElement.style(.number(1)) == nil)
    }
}
