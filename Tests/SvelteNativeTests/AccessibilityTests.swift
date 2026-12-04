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
        let battery = element(2, ["rotor": "Warnings"], [text(3, "Low  battery")])
        let disk = element(5, ["rotor": ["Warnings", "Errors"], "aria-label": "Disk full"], [text(6, "Disk")])
        let rotors = Accessibility.rotors(in: element(1, [:], [battery, element(4, [:], [disk]), element(7, [:], [text(8, "Saved")])]))
        #expect(rotors.map(\.name) == ["Warnings", "Errors"])
        #expect(rotors.first?.entries == [RotorEntry(id: 2, label: "Low battery"), RotorEntry(id: 5, label: "Disk full")])
        #expect(rotors.last?.entries == [RotorEntry(id: 5, label: "Disk full")])
        #expect(ModifierSet.byAttribute["rotor"] == [.accessible, .navigated])
        #expect(ModifierSet.byAttribute["linkedgroup"] == [.accessible, .navigated])
    }

    @Test func keepsEntriesNestedInALinkedGroupOrAnotherEntry() {
        let inner = element(4, ["rotor": "Warnings"], [text(5, "Battery")])
        let group = element(2, ["linkedgroup": "totals"], [element(3, [:], [inner])])
        let outer = element(6, ["rotor": "Warnings", "aria-label": "Disk"], [element(7, ["rotor": "Errors"], [text(8, "Full")])])
        let rotors = Accessibility.rotors(in: element(1, [:], [group, outer]))
        #expect(rotors.map(\.name) == ["Warnings", "Errors"])
        #expect(rotors.first?.entries.map(\.label) == ["Battery", "Disk"])
        #expect(rotors.last?.entries == [RotorEntry(id: 7, label: "Full")])
    }

    @Test func keepsEntriesInLazyListRowsThatHaveNotLoaded() {
        var rows: Array<Node> = []
        for index in 0..<300 {
            rows.append(element(10 + index * 2, index == 290 ? ["rotor": "Warnings"] : [:], [text(11 + index * 2, "Row \(index)")]))
        }
        let list = element(2, [:], rows, name: "sn-list")
        #expect(Accessibility.rotors(in: element(1, [:], [list])).first?.entries == [RotorEntry(id: 590, label: "Row 290")])
    }

    @Test func leavesTheEntriesOfNestedScreensAndDialogsToThem() {
        let screen = element(3, [:], [element(4, ["rotor": "Warnings"], [text(5, "Screen")])], name: "sn-screen")
        let dialog = element(6, ["open": true], [element(7, ["rotor": "Warnings"], [text(8, "Dialog")])], name: "dialog")
        let root = element(1, [:], [element(2, ["rotor": "Warnings"], [text(9, "Root")]), screen, dialog])
        #expect(Accessibility.rotors(in: root).first?.entries.map(\.label) == ["Root"])
        #expect(Accessibility.rotors(in: screen).first?.entries.map(\.label) == ["Screen"])
        #expect(Accessibility.rotors(in: dialog).first?.entries.map(\.label) == ["Dialog"])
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
        #expect(Accessibility.traits(of: ["role": "destructive", "traits": "playsSound"]) == .playsSound)
        #expect(ModifierSet.byAttribute["role"] == [.accessible, .described, .acted])
        #expect(ModifierSet.byAttribute["aria-hidden"] == [.accessible, .a11yHidden])
    }

    @Test func replacesTheDefaultTraitsWithTheRole() {
        let replaced: AccessibilityTraits = [.isLink, .isImage, .isHeader, .isSearchField, .isToggle, .isStaticText]
        #expect(Accessibility.replacedTraits(of: ["role": "button"]) == replaced)
        #expect(Accessibility.replacedTraits(of: ["role": "group"]) == replaced.union(.isButton))
        #expect(Accessibility.replacedTraits(of: ["role": "switch"]) == replaced.subtracting(.isToggle))
        #expect(Accessibility.replacedTraits(of: ["role": "heading", "traits": "staticText"]).contains(.isStaticText) == false)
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
