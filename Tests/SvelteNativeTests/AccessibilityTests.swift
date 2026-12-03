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
        let disk = element(5, ["a11yrotor": ["Warnings", "Errors"], "a11ylabel": "Disk full"], [text(6, "Disk")])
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
        #expect(ModifierSet.byAttachment["a11yrepresentation"] == .attachments)
    }

    @Test func readsTraitNames() {
        #expect(Accessibility.traits(.string("header")) == .isHeader)
        #expect(Accessibility.traits(.array([.string("button"), .string("selected")])) == [.isButton, .isSelected])
        #expect(Accessibility.traits(.array([.string("toggle"), .string("sparkly")])) == .isToggle)
        #expect(Accessibility.traits(.string("sparkly")) == nil)
        #expect(Accessibility.traits(nil) == nil)
    }

    @Test func readsChildBehaviorsHeadingsAndNames() {
        #expect(Accessibility.children("combine") == .combine)
        #expect(Accessibility.children("contain") == .contain)
        #expect(Accessibility.children("ignore") == .ignore)
        #expect(Accessibility.children("merge") == nil)
        #expect(Accessibility.heading(.number(1)) == .h1)
        #expect(Accessibility.heading(.number(6)) == .h6)
        #expect(Accessibility.heading(.bool(true)) == .unspecified)
        #expect(Accessibility.heading(.string("")) == .unspecified)
        #expect(Accessibility.heading(.string("false")) == nil)
        #expect(Accessibility.heading(.string("unspecified")) == nil)
        #expect(Accessibility.heading(.number(7)) == nil)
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
