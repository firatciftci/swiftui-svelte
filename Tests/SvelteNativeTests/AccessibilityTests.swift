import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
struct AccessibilityTests {
    private func element(
        _ id: Int, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = [], name: String = "span"
    ) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func text(_ id: Int, _ text: String) -> Node {
        Node(id: id, kind: .text, name: "", text: text)
    }

    @Test func gathersTheEntriesOfEachRotorInOrder() {
        let battery = Accessibility.rotorEntries(of: element(2, ["ios:rotor": "Warnings"], [text(3, "Low  battery")]))
        let disk = Accessibility.rotorEntries(
            of: element(5, ["ios:rotor": ["Warnings", "Errors"], "aria-label": "Disk full"], [text(6, "Disk")]))
        #expect(battery == [RotorEntry(id: 2, rotor: "Warnings", label: "Low battery")])
        #expect(Accessibility.rotorEntries(of: element(7, [:], [text(8, "Saved")])).isEmpty)
        let rotors = Accessibility.rotors(battery + disk + battery)
        #expect(rotors.map(\.name) == ["Warnings", "Errors"])
        #expect(rotors.first?.entries.map(\.label) == ["Low battery", "Disk full"])
        #expect(rotors.last?.entries == [RotorEntry(id: 5, rotor: "Errors", label: "Disk full")])
        #expect(ModifierSet.byAttribute["ios:rotor"] == [.accessible, .navigated])
        #expect(ModifierSet.byAttribute["ios:linked-group"] == [.accessible, .navigated])
    }

    @Test func turnsTheButtonsOfSnActionsIntoActions() {
        let parent = element(1, [:], [element(2, [:], [element(3, [:], [text(4, "Share")], name: "button")], name: "sn-actions")])
        #expect(parent.attachment("sn-actions")?.id == 2)
        #expect(parent.renderedChildren.isEmpty)
        #expect(parent.modifiers.isSuperset(of: [.accessible, .acted]))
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
        #expect(Accessibility.traits(.string("staticText")) == .isStaticText)
        #expect(Accessibility.traits(.array([.string("playsSound"), .string("keyboardKey")])) == [.playsSound, .isKeyboardKey])
        #expect(Accessibility.traits(.array([.string("causesPageTurn"), .string("sparkly")])) == .causesPageTurn)
        #expect(Accessibility.traits(.string("button")) == nil)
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
        #expect(Accessibility.traits(of: ["role": "destructive", "ios:traits": "playsSound"]) == .playsSound)
        #expect(ModifierSet.byAttribute["role"] == [.accessible, .described, .acted])
        #expect(ModifierSet.byAttribute["aria-hidden"] == [.accessible, .a11yHidden])
    }

    @Test func replacesTheDefaultTraitsWithTheRole() {
        let replaced: AccessibilityTraits = [.isLink, .isImage, .isHeader, .isSearchField, .isToggle, .isStaticText]
        #expect(Accessibility.replacedTraits(of: ["role": "button"]) == replaced)
        #expect(Accessibility.replacedTraits(of: ["role": "group"]) == replaced.union(.isButton))
        #expect(Accessibility.replacedTraits(of: ["role": "switch"]) == replaced.subtracting(.isToggle))
        #expect(Accessibility.replacedTraits(of: ["role": "heading", "ios:traits": "staticText"]).contains(.isStaticText) == false)
        #expect(Accessibility.replacedTraits(of: ["role": "destructive"]).isEmpty)
        #expect(Accessibility.replacedTraits(of: [:]).isEmpty)
    }

    @Test func readsChildBehaviorsHeadingsAndNames() {
        #expect(Accessibility.children(of: element(1, ["role": "group"], name: "hstack")) == .combine)
        #expect(Accessibility.children(of: element(1, ["role": "button"], name: "div")) == .combine)
        #expect(Accessibility.children(of: element(1, ["role": "checkbox", "aria-label": "Remember"], name: "vstack")) == .combine)
        #expect(Accessibility.children(of: element(1, ["role": "img", "aria-label": "Chart"], name: "section")) == .ignore)
        #expect(Accessibility.children(of: element(1, ["aria-label": "Grouped"], name: "vstack")) == .contain)
        #expect(Accessibility.children(of: element(1, ["role": "slider", "aria-label": "Rating"], name: "hstack")) == nil)
        #expect(Accessibility.children(of: element(1, ["role": "heading"], name: "div")) == nil)
        #expect(Accessibility.children(of: element(1, [:], name: "div")) == nil)
        #expect(Accessibility.children(of: element(1, ["role": "button", "aria-label": "Save"])) == nil)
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
