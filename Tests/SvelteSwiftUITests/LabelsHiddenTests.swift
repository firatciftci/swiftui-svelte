import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct LabelsHiddenTests {
    private func width(_ outer: [String: JSONValue], _ inner: [String: JSONValue] = [:]) throws -> Int {
        let toggle = Toggle("A long label for the toggle", isOn: .constant(true))
            .modifier(Preferences(attributes: inner))
            .modifier(Preferences(attributes: outer))
        let renderer = ImageRenderer(content: toggle)
        return try #require(renderer.cgImage).width
    }

    @Test func hidesTheLabelsOfControlsInside() throws {
        let shown = try width([:])
        let hidden = try width(["labelshidden": .bool(true)])
        #expect(hidden < shown / 2)
        #expect(try width(["labelshidden": .bool(true)], ["labelshidden": .bool(false)]) == shown)
    }
}
