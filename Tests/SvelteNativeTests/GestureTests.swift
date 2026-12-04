import SwiftUI
import Testing

@testable import SvelteNative

struct GestureTests {
    @Test func roundsGesturePointsAndVectors() {
        #expect(Gestures.point(CGPoint(x: 1.23456, y: -2.5)) == ["x": 1.23, "y": -2.5])
        #expect(Gestures.vector(CGSize(width: 10, height: 0.005)) == ["x": 10, "y": 0.01])
        #expect(Gestures.rounded(3.14159) == 3.14)
    }

    @Test func reportsHoverPhasesWithAndWithoutALocation() {
        let enter = Gestures.hover("enter", CGPoint(x: 4.5, y: 2), origin: CGPoint(x: 10, y: 100))
        #expect(enter == ["phase": "enter", "location": ["x": 4.5, "y": 2], "client": ["x": 14.5, "y": 102]])
        #expect(Gestures.hover("exit", nil) == ["phase": "exit"])
    }

    @Test func reportsATapAtTheElementAndInTheWindow() {
        #expect(Gestures.tap(CGPoint(x: 3, y: 4), client: CGPoint(x: 23, y: 104)) == ["x": 3, "y": 4, "client": ["x": 23, "y": 104]])
        #expect(Gestures.tap(CGPoint(x: 3, y: 4), client: nil) == ["x": 3, "y": 4])
    }

    @Test func readsTheHoverEffect() {
        #expect(PointerStyle(.string("lift")) == .lift)
        #expect(PointerStyle(.string("highlight")) == .highlight)
        #expect(PointerStyle(.string("automatic")) == .automatic)
        #expect(PointerStyle(.bool(true)) == .automatic)
        #expect(PointerStyle(.bool(false)) == .disabled)
        #expect(PointerStyle(.string("wobble")) == nil)
        #expect(PointerStyle(nil) == nil)
        #expect(ModifierSet.byAttribute["hovereffect"] == .pointer)
    }
}
