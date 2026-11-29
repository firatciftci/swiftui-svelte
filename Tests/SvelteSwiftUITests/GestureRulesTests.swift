import Testing

@testable import SvelteSwiftUI

struct GestureRulesTests {
    @Test func readsAPriorityAndASequence() {
        #expect(GestureRules(["priority": "high"]) == GestureRules(priority: .high))
        #expect(GestureRules(["priority": "simultaneous"]) == GestureRules(priority: .simultaneous))
        #expect(GestureRules(["sequence": ["longpress", "drag"]]) == GestureRules(holdsBeforeDrag: true))
        #expect(
            GestureRules(["priority": "normal", "sequence": ["longpress", "drag"]])
                == GestureRules(priority: .normal, holdsBeforeDrag: true))
        #expect(GestureRules([:]) == GestureRules())
    }

    @Test func rejectsRulesItCantFollow() {
        #expect(GestureRules("high") == nil)
        #expect(GestureRules(["priority": "urgent"]) == nil)
        #expect(GestureRules(["sequence": ["drag", "longpress"]]) == nil)
        #expect(GestureRules(["sequence": ["longpress"]]) == nil)
        #expect(GestureRules(["exclusive": true]) == nil)
    }

    @Test func givesTapsAndDragsTheirOwnDefaultPriority() {
        #expect(GestureRules().priority(for: .presses) == .normal)
        #expect(GestureRules().priority(for: .motions) == .simultaneous)
        #expect(GestureRules(priority: .high).priority(for: .motions) == .high)
        #expect(GestureRules(priority: .normal).priority(for: .presses) == .normal)
    }
}
