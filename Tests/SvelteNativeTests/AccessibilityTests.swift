import SwiftUI
import Testing

@testable import SvelteNative

private func batch(_ tokens: Array<Any>) -> String {
    let data = (try? JSONSerialization.data(withJSONObject: tokens)) ?? Data()
    return String(bytes: data, encoding: .utf8) ?? ""
}

private indirect enum Tree {
    case element(Int, String, [String: Any], Array<Self>)
    case text(Int, String)
}

private struct Records {
    var names: Array<String> = []
    var tokens: Array<Any> = []

    mutating func name(_ name: String) -> Int {
        if let index = names.firstIndex(of: name) { return index }
        names.append(name)
        return names.count - 1
    }

    mutating func add(_ tree: Tree) {
        switch tree {
        case let .text(id, text):
            tokens += [-id, text]
        case let .element(id, name, attributes, children):
            tokens += [id, self.name(name), attributes.count]
            for (key, value) in attributes { tokens += [self.name(key), value] }
            tokens.append(children.count)
            for child in children { add(child) }
        }
    }
}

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

    private func tree(_ id: Int, _ attributes: [String: Any] = [:], _ children: Array<Tree> = [], name: String = "span") -> Tree {
        .element(id, name, attributes, children)
    }

    private func store(_ trees: Array<Tree>) -> NodeStore {
        var records = Records()
        for tree in trees {
            records.tokens += [1, 1, 0]
            records.add(tree)
        }
        let store = NodeStore()
        store.apply(batch([0, 1, NodeStore.protocolVersion, 0] + records.names.flatMap { [7, $0] } + records.tokens))
        return store
    }

    private func rotors(of host: Int, in store: NodeStore) -> Array<(name: String, entries: Array<RotorEntry>)> {
        guard let node = store.node(host) else { return [] }
        return store.rotors.list(for: node)
    }

    private func labels(of host: Int, in store: NodeStore) -> Array<String> {
        rotors(of: host, in: store).first?.entries.map(\.label) ?? []
    }

    @Test func gathersTheEntriesOfEachRotorInOrder() {
        let battery = tree(2, ["rotor": "Warnings"], [.text(3, "Low  battery")])
        let disk = tree(5, ["rotor": ["Warnings", "Errors"], "aria-label": "Disk full"], [.text(6, "Disk")])
        let store = store([battery, tree(4, [:], [disk]), tree(7, [:], [.text(8, "Saved")])])
        let rotors = rotors(of: 1, in: store)
        #expect(rotors.map(\.name) == ["Warnings", "Errors"])
        #expect(rotors.first?.entries == [RotorEntry(id: 2, label: "Low battery"), RotorEntry(id: 5, label: "Disk full")])
        #expect(rotors.last?.entries == [RotorEntry(id: 5, label: "Disk full")])
        #expect(ModifierSet.byAttribute["rotor"] == [.accessible, .navigated])
        #expect(ModifierSet.byAttribute["linkedgroup"] == [.accessible, .navigated])
    }

    @Test func keepsEntriesNestedInALinkedGroupOrAnotherEntry() {
        let inner = tree(4, ["rotor": "Warnings"], [.text(5, "Battery")])
        let group = tree(2, ["linkedgroup": "totals"], [tree(3, [:], [inner])])
        let outer = tree(6, ["rotor": "Warnings", "aria-label": "Disk"], [tree(7, ["rotor": "Errors"], [.text(8, "Full")])])
        let rotors = rotors(of: 1, in: store([group, outer]))
        #expect(rotors.map(\.name) == ["Warnings", "Errors"])
        #expect(rotors.first?.entries.map(\.label) == ["Battery", "Disk"])
        #expect(rotors.last?.entries == [RotorEntry(id: 7, label: "Full")])
    }

    @Test func keepsEntriesInLazyListRowsThatHaveNotLoaded() {
        var rows: Array<Tree> = []
        for index in 0..<300 {
            rows.append(tree(10 + index * 2, index == 290 ? ["rotor": "Warnings"] : [:], [.text(11 + index * 2, "Row \(index)")]))
        }
        let store = store([tree(2, [:], rows, name: "sn-list")])
        #expect(rotors(of: 1, in: store).first?.entries == [RotorEntry(id: 590, label: "Row 290")])
    }

    @Test func leavesTheEntriesOfNestedScreensAndDialogsToThem() {
        let screen = tree(3, [:], [tree(4, ["rotor": "Warnings"], [.text(5, "Screen")])], name: "sn-screen")
        let dialog = tree(6, ["open": true], [tree(7, ["rotor": "Warnings"], [.text(8, "Dialog")])], name: "dialog")
        let store = store([tree(2, ["rotor": "Warnings"], [.text(9, "Root")]), screen, dialog])
        #expect(labels(of: 1, in: store) == ["Root"])
        #expect(labels(of: 3, in: store) == ["Screen"])
        #expect(labels(of: 6, in: store) == ["Dialog"])
    }

    @Test func ordersEntriesAfterTheyMove() {
        let rows = (0..<4).map { index in
            tree(10 + index * 3, [:], [tree(11 + index * 3, ["rotor": "Rows"], [.text(12 + index * 3, "Row \(index)")])])
        }
        let store = store([tree(2, [:], rows, name: "sn-list")])
        #expect(labels(of: 1, in: store) == ["Row 0", "Row 1", "Row 2", "Row 3"])
        store.apply(batch([2, 2, 10, 19, 2, 2, 10, 16, 2, 2, 0, 10]))
        #expect(labels(of: 1, in: store) == ["Row 3", "Row 2", "Row 1", "Row 0"])
        store.apply(batch([2, 19, 0, 14]))
        #expect(labels(of: 1, in: store) == ["Row 3", "Row 1", "Row 2", "Row 0"])
    }

    @Test func ordersNewEntriesWhereverTheyArrive() {
        let rows = [tree(3, ["rotor": "Rows"], [.text(4, "B")]), tree(5, ["rotor": "Rows"], [.text(6, "C")])]
        let store = store([tree(2, [:], rows, name: "sn-list")])
        #expect(labels(of: 1, in: store) == ["B", "C"])
        store.apply(batch([1, 2, 0, 7, 1, 1, 2, "Rows", 1, -8, "D"]))
        #expect(labels(of: 1, in: store) == ["B", "C", "D"])
        store.apply(batch([1, 2, 0, 9, 1, 1, 2, "Rows", 1, -10, "E", 1, 2, 3, 11, 1, 1, 2, "Rows", 1, -12, "A"]))
        #expect(labels(of: 1, in: store) == ["A", "B", "C", "D", "E"])
    }

    @Test func relabelsAnEntryWhenItsTextOrLabelChanges() {
        let store = store([tree(2, ["rotor": "Rows"], [tree(3, [:], [.text(4, "Old")])])])
        #expect(labels(of: 1, in: store) == ["Old"])
        store.apply(batch([6, 4, "New", 1, 3, 0, -5, "er"]))
        #expect(labels(of: 1, in: store) == ["Newer"])
        store.apply(batch([7, "aria-label", 4, 2, 2, "Label"]))
        #expect(labels(of: 1, in: store) == ["Label"])
        store.apply(batch([5, 2, 2, 3, 5]))
        #expect(labels(of: 1, in: store) == ["New"])
    }

    @Test func relabelsAnEntryWhenTextInADialogInsideItChanges() {
        let dialog = tree(4, ["open": true], [tree(5, [:], [.text(6, "Draft")])], name: "dialog")
        let store = store([tree(2, ["rotor": "Rows"], [.text(3, "Row "), dialog])])
        #expect(labels(of: 1, in: store) == ["Row Draft"])
        store.apply(batch([6, 6, "Final"]))
        #expect(labels(of: 1, in: store) == ["Row Final"])
        store.apply(batch([1, 5, 0, -7, " copy"]))
        #expect(labels(of: 1, in: store) == ["Row Final copy"])
    }

    @Test func givesAnEntryUnderANestedHostToThatHost() {
        let dialog = tree(5, ["open": true], [tree(6, [:], [tree(7, ["rotor": "Rows"], [.text(8, "In dialog")])])], name: "dialog")
        let screen = tree(3, [:], [tree(4, ["rotor": "Rows"], [.text(9, "In screen")]), dialog], name: "sn-screen")
        let store = store([tree(2, [:], [screen], name: "sn-stack"), tree(10, ["rotor": "Rows"], [.text(11, "At root")])])
        #expect(labels(of: 1, in: store) == ["At root"])
        #expect(labels(of: 3, in: store) == ["In screen"])
        #expect(labels(of: 5, in: store) == ["In dialog"])
        store.apply(batch([2, 3, 4, 6]))
        #expect(labels(of: 3, in: store) == ["In dialog", "In screen"])
        #expect(labels(of: 5, in: store).isEmpty)
        store.apply(batch([2, 1, 2, 4]))
        #expect(labels(of: 1, in: store) == ["In screen", "At root"])
        #expect(labels(of: 3, in: store) == ["In dialog"])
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
        #expect(Accessibility.children(of: element(1, ["role": "group"], name: "sn:row")) == .combine)
        #expect(Accessibility.children(of: element(1, ["role": "button"], name: "div")) == .combine)
        #expect(Accessibility.children(of: element(1, ["role": "checkbox", "aria-label": "Remember"], name: "sn:column")) == .combine)
        #expect(Accessibility.children(of: element(1, ["role": "img", "aria-label": "Chart"], name: "section")) == .ignore)
        #expect(Accessibility.children(of: element(1, ["aria-label": "Grouped"], name: "sn:column")) == .contain)
        #expect(Accessibility.children(of: element(1, ["role": "slider", "aria-label": "Rating"], name: "sn:row")) == nil)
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
