import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
struct AccessibilityTests {
    private func element(_ id: Int, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        let node = Node(id: id, kind: .element, name: "span", text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func text(_ id: Int, _ text: String) -> Node {
        Node(id: id, kind: .text, name: "", text: text)
    }

    @Test func gathersTheEntriesOfEachRotorInOrder() {
        let battery = element(2, ["a11yrotor": "Warnings"], [text(3, "Low  battery")])
        let disk = element(5, ["a11yrotor": ["Warnings", "Errors"], "aria-label": "Disk full"], [text(6, "Disk")])
        let plain = element(7, [:], [text(8, "Saved")])
        let root = element(1, ["a11yrotors": ["Warnings", "Errors"]], [battery, element(4, [:], [disk]), plain])
        #expect(
            Accessibility.rotorEntries("Warnings", in: root) == [
                RotorEntry(id: 2, label: "Low battery"), RotorEntry(id: 5, label: "Disk full"),
            ])
        #expect(Accessibility.rotorEntries("Errors", in: root) == [RotorEntry(id: 5, label: "Disk full")])
        #expect(Accessibility.rotorEntries("Missing", in: root).isEmpty)
        #expect(ModifierSet.byAttribute["a11yrotor"] == [.accessible, .navigated])
        #expect(ModifierSet.byAttribute["a11yrotors"] == [.accessible, .navigated])
        #expect(ModifierSet.byAttribute["a11ylinkedgroup"] == [.accessible, .navigated])
    }

    @Test func readsASliderRoleAsOneAdjustableValue() {
        #expect(Accessibility.arrow(.increment) == ["key": "up", "characters": "", "modifiers": [], "phase": "down"])
        #expect(Accessibility.arrow(.decrement)["key"] == "down")
        #expect(ModifierSet.byAttribute["role"]?.contains(.acted) == true)
        #expect(ModifierSet.byAttribute["aria-valuenow"]?.contains(.described) == true)
        #expect(ModifierSet.byAttribute["aria-valuemax"]?.contains(.acted) == true)
        #expect(Accessibility.sliderRange(["aria-valuemin": .number(1), "aria-valuemax": .number(5)]) == 1...5)
        #expect(Accessibility.sliderRange([:]) == 0...100)
        #expect(Accessibility.sliderRange(["aria-valuemin": .number(9), "aria-valuemax": .number(2)]) == 9...9)
        #expect(Accessibility.arrows(from: 3, to: 5) == [Accessibility.arrow(.increment), Accessibility.arrow(.increment)])
        #expect(Accessibility.arrows(from: 3, to: 1).count == 2)
        #expect(Accessibility.arrows(from: 3, to: 1).first == Accessibility.arrow(.decrement))
        #expect(Accessibility.arrows(from: 3, to: 3.2).isEmpty)
    }

    @Test func readsTraitNames() {
        #expect(Accessibility.traits(.string("header")) == .isHeader)
        #expect(Accessibility.traits(.array([.string("button"), .string("selected")])) == [.isButton, .isSelected])
        #expect(Accessibility.traits(.array([.string("toggle"), .string("sparkly")])) == .isToggle)
        #expect(Accessibility.traits(.string("sparkly")) == nil)
        #expect(Accessibility.traits(nil) == nil)
    }

    @Test func readsTraitsFromARIARolesAndStates() {
        #expect(Accessibility.traits(of: ["role": "button"]) == .isButton)
        #expect(Accessibility.traits(of: ["role": "link"]) == .isLink)
        #expect(Accessibility.traits(of: ["role": "img"]) == .isImage)
        #expect(Accessibility.traits(of: ["role": "heading"]) == .isHeader)
        #expect(Accessibility.traits(of: ["role": "searchbox"]) == .isSearchField)
        #expect(Accessibility.traits(of: ["role": "switch", "aria-checked": true]) == [.isButton, .isToggle, .isSelected])
        #expect(Accessibility.traits(of: ["role": "checkbox", "aria-checked": "false"]) == [.isButton, .isToggle])
        #expect(Accessibility.traits(of: ["role": "button", "aria-pressed": "true"]) == [.isButton, .isToggle, .isSelected])
        #expect(Accessibility.traits(of: ["aria-pressed": "mixed"]) == .isToggle)
        #expect(Accessibility.traits(of: ["aria-selected": true, "aria-modal": "true"]) == [.isSelected, .isModal])
        #expect(Accessibility.traits(of: ["aria-selected": false, "aria-modal": "false"]).isEmpty)
        #expect(Accessibility.traits(of: ["role": "destructive", "a11ytraits": "playsSound"]) == .playsSound)
        #expect(ModifierSet.byAttribute["role"] == [.accessible, .described, .acted])
        #expect(ModifierSet.byAttribute["aria-hidden"] == [.accessible, .a11yHidden])
    }

    @Test func readsChildBehaviorsHeadingsAndNames() {
        #expect(Accessibility.children("combine") == .combine)
        #expect(Accessibility.children("contain") == .contain)
        #expect(Accessibility.children("ignore") == .ignore)
        #expect(Accessibility.children("merge") == nil)
        #expect(Accessibility.heading(of: ["role": "heading", "aria-level": 1]) == .h1)
        #expect(Accessibility.heading(of: ["role": "heading", "aria-level": "6"]) == .h6)
        #expect(Accessibility.heading(of: ["role": "heading"]) == .unspecified)
        #expect(Accessibility.heading(of: ["role": "heading", "aria-level": 7]) == .unspecified)
        #expect(Accessibility.heading(of: ["aria-level": 2]) == nil)
        #expect(Accessibility.heading(of: ["role": "button", "aria-level": 2]) == nil)
        #expect(Accessibility.names(.array([.string("Reset"), .string(""), .number(2)])) == ["Reset", "2"])
        #expect(Accessibility.names(.string("Reset")) == ["Reset"])
        #expect(Accessibility.names(.string("")).isEmpty)
    }

    @Test func reportsAccessibilitySettingsInTheEnvironment() {
        var snapshot = EnvironmentSnapshot()
        snapshot.accessibility = AccessibilitySettings(voiceOver: true, boldText: true)
        let dictionary = snapshot.dictionary
        #expect(dictionary["voiceOver"] == true)
        #expect(dictionary["boldText"] == true)
        #expect(dictionary["switchControl"] == false)
        #expect(dictionary["buttonShapes"] == false)
    }
}
