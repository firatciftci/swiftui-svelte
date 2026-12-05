#if DEBUG
    import CoreGraphics
    import Foundation
    import Testing

    @testable import SvelteNative

    @MainActor
    private final class FakeSurface: InputSurface {
        var bounds = CGRect(x: 0, y: 0, width: 400, height: 800)
        var controls: Array<FakeControl> = []
        var field: FakeField?
        var settles = 0

        func settle() { settles += 1 }

        func elements(probing _: CGPoint?) -> Array<InspectableElement> {
            controls.map { control in
                InspectableElement(
                    frame: control.frame, label: control.label, identifier: control.identifier, isEnabled: control.isEnabled,
                    isReachable: control.isReachable,
                    activate: {
                        control.activations += 1
                        return control.responds
                    })
            }
        }

        func textInput(covering frame: CGRect?, placeholder: String?) -> TextInput? {
            guard let field, frame.map(field.frame.intersects) ?? (placeholder == field.placeholder) else { return nil }
            return input(field)
        }

        func focusedInput() -> TextInput? {
            field.flatMap { $0.isFocused ? input($0) : nil }
        }

        private func input(_ field: FakeField) -> TextInput {
            TextInput(
                isEnabled: field.isEnabled, isReachable: field.isReachable,
                focus: {
                    field.isFocused = true
                    return true
                },
                insert: { field.text += $0 },
                deleteBackward: { field.text = String(field.text.dropLast()) })
        }
    }

    private final class FakeControl {
        let frame: CGRect
        let label: String
        let identifier: String?
        let isEnabled: Bool
        let isReachable: Bool
        let responds: Bool
        var activations = 0

        init(
            _ frame: CGRect, label: String = "", identifier: String? = nil, isEnabled: Bool = true, isReachable: Bool = true,
            responds: Bool = true
        ) {
            self.frame = frame
            self.label = label
            self.identifier = identifier
            self.isEnabled = isEnabled
            self.isReachable = isReachable
            self.responds = responds
        }
    }

    private final class FakeField {
        let frame: CGRect
        let placeholder: String?
        var isEnabled = true
        var isReachable = true
        var isFocused = false
        var text = ""

        init(_ frame: CGRect, placeholder: String? = nil) {
            self.frame = frame
            self.placeholder = placeholder
        }
    }

    private func makeNode(_ id: Int, _ name: String, _ attributes: [String: JSONValue] = [:], children: Array<Node> = []) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        for child in children { child.parentID = id }
        return node
    }

    private func entry(_ value: JSONValue?, _ key: String) -> JSONValue? {
        guard case let .object(fields) = value else { return nil }
        return fields[key]
    }

    private func words(_ id: Int, _ text: String) -> Node {
        Node(id: id, kind: .text, name: "", text: text)
    }

    @MainActor
    private struct Harness {
        let surface = FakeSurface()
        let root: Node
        var frames: [Int: CGRect] = [:]

        init(_ root: Node) { self.root = root }

        func input(recording sink: @escaping (Int, String) -> Void = { _, _ in }) -> InspectorInput {
            var byID: [Int: Node] = [:]
            for node in InspectorTree.flatten([root]) { byID[node.id] = node }
            let frames = frames
            return InspectorInput(
                roots: [root], surface: surface, measure: { node, _ in frames[node.id] }, node: { byID[$0] },
                dispatch: { id, type, _ in sink(id, type) })
        }

        func node(_ id: Int) -> Node {
            InspectorTree.flatten([root]).first { $0.id == id } ?? root
        }
    }

    @MainActor
    struct DevtoolsInputTests {
        private let buttonFrame = CGRect(x: 10, y: 10, width: 80, height: 40)

        private func code(_ body: () async throws -> JSONValue) async -> String? {
            do {
                _ = try await body()
                return nil
            } catch let error as InspectorError {
                return error.code
            } catch {
                return "\(error)"
            }
        }

        @Test func activatesTheControlUnderTheNodeTheFirstTime() async throws {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "button", children: [words(3, "Save")])]))
            harness.frames[2] = buttonFrame
            let control = FakeControl(buttonFrame, label: "Save")
            harness.surface.controls = [control]
            let result = try await harness.input().tap(harness.node(2))
            #expect(entry(result, "path") == "accessibility")
            #expect(control.activations == 1)
            #expect(harness.surface.settles == 1)
        }

        @Test func refusesADisabledNodeOrOneInsideADisabledAncestor() async {
            var harness = Harness(
                makeNode(1, "sn:column", ["disabled": true], children: [makeNode(2, "button"), makeNode(3, "button", ["disabled": false])]))
            harness.frames = [2: buttonFrame, 3: buttonFrame]
            harness.surface.controls = [FakeControl(buttonFrame)]
            #expect(await code { try await harness.input().tap(harness.node(2)) } == "disabled")
            #expect(await code { try await harness.input().tap(harness.node(3)) } == "disabled")
            #expect(harness.surface.controls[0].activations == 0)
        }

        @Test func refusesAControlThePlatformReportsAsDisabled() async {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "button")]))
            harness.frames[2] = buttonFrame
            harness.surface.controls = [FakeControl(buttonFrame, isEnabled: false)]
            #expect(await code { try await harness.input().tap(harness.node(2)) } == "disabled")
        }

        @Test func refusesInertHiddenAndUntouchableNodes() async {
            for attributes: [String: JSONValue] in [["inert": true], ["hidden": true], ["hittestable": false]] {
                var harness = Harness(makeNode(1, "sn:column", attributes, children: [makeNode(2, "button")]))
                harness.frames[2] = buttonFrame
                harness.surface.controls = [FakeControl(buttonFrame)]
                #expect(await code { try await harness.input().tap(harness.node(2)) } == "inert")
            }
        }

        @Test func refusesANodeCoveredByAnotherView() async {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "button")]))
            harness.frames[2] = buttonFrame
            harness.surface.controls = [
                FakeControl(buttonFrame, label: "Save", isReachable: false),
                FakeControl(CGRect(x: 0, y: 0, width: 400, height: 100), label: "Banner"),
            ]
            #expect(await code { try await harness.input().tap(harness.node(2)) } == "covered")
        }

        @Test func refusesANodeOutsideAMountedAlert() async {
            let alert = makeNode(5, "alert", children: [makeNode(6, "button", children: [words(7, "Clear")])])
            let root = makeNode(1, "sn:column", children: [makeNode(2, "button"), alert])
            root.presented = [alert]
            var harness = Harness(root)
            harness.frames = [2: buttonFrame]
            harness.surface.controls = [
                FakeControl(buttonFrame), FakeControl(CGRect(x: 100, y: 300, width: 100, height: 44), label: "Clear"),
            ]
            #expect(await code { try await harness.input().tap(harness.node(2)) } == "covered")
            let result = try? await harness.input().tap(harness.node(6))
            #expect(entry(result, "path") == "accessibility")
        }

        @Test func refusesANodeOffScreen() async {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "button")]))
            harness.frames[2] = CGRect(x: 10, y: 900, width: 80, height: 40)
            #expect(await code { try await harness.input().tap(harness.node(2)) } == "offscreen")
        }

        @Test func fallsBackToTheTapHandlerForAViewWithoutAControl() async throws {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "zstack", ["listens": ["tap"]])]))
            harness.frames[2] = buttonFrame
            var events: Array<String> = []
            let result = try await harness.input { events.append("\($0) \($1)") }.tap(harness.node(2))
            #expect(entry(result, "path") == "handler")
            #expect(entry(result, "point") == ["x": 40, "y": 20])
            #expect(events == ["2 tap"])
        }

        @Test func refusesAViewWithNeitherAControlNorATapHandler() async {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "zstack")]))
            harness.frames[2] = buttonFrame
            #expect(await code { try await harness.input().tap(harness.node(2)) } == "unsupported")
        }

        @Test func activatesByLabelWhenTheNodeHasNoFrame() async throws {
            let harness = Harness(makeNode(1, "sn-toolbar", children: [makeNode(2, "button", children: [words(3, "Done")])]))
            let control = FakeControl(.zero, label: "Done")
            harness.surface.controls = [control]
            let result = try await harness.input().tap(harness.node(2))
            #expect(entry(result, "path") == "accessibility")
            #expect(control.activations == 1)
        }

        @Test func reachesNativeControlsWithoutANodeByLabel() async throws {
            let harness = Harness(makeNode(1, "sn:column"))
            let back = FakeControl(CGRect(x: 0, y: 40, width: 60, height: 44), label: "Back")
            harness.surface.controls = [FakeControl(.zero, label: "Back", isReachable: false), back]
            _ = try await harness.input().tap(label: "Back", identifier: nil)
            #expect(back.activations == 1)
            #expect(await code { try await harness.input().tap(label: "Missing", identifier: nil) } == "not_found")
        }

        @Test func typesIntoTheNativeFieldAndSubmits() async throws {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "input")]))
            harness.frames[2] = buttonFrame
            let field = FakeField(buttonFrame)
            harness.surface.field = field
            let result = try await harness.input().type(harness.node(2), text: "Milk", submit: true)
            #expect(entry(result, "path") == "keyboard")
            #expect(field.isFocused)
            #expect(field.text == "Milk\n")
        }

        @Test func refusesTypingIntoACoveredOrDisabledField() async {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "input")]))
            harness.frames[2] = buttonFrame
            let field = FakeField(buttonFrame)
            harness.surface.field = field
            field.isReachable = false
            #expect(await code { try await harness.input().type(harness.node(2), text: "x", submit: false) } == "covered")
            field.isReachable = true
            field.isEnabled = false
            #expect(await code { try await harness.input().type(harness.node(2), text: "x", submit: false) } == "disabled")
            #expect(field.text.isEmpty)
        }

        @Test func editsTheFocusedFieldWithKeys() async throws {
            let harness = Harness(makeNode(1, "sn:column"))
            let field = FakeField(buttonFrame)
            field.isFocused = true
            field.text = "ab"
            harness.surface.field = field
            _ = try await harness.input().key("delete", on: nil)
            _ = try await harness.input().key("c", on: nil)
            #expect(field.text == "ac")
        }

        @Test func sendsOtherKeysToTheNodesKeyHandler() async throws {
            let harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "zstack", ["listens": ["keypress"]])]))
            var events: Array<String> = []
            _ = try await harness.input { events.append("\($0) \($1)") }.key("escape", on: harness.node(2))
            #expect(events == ["2 keypress"])
            #expect(await code { try await harness.input().key("escape", on: harness.node(1)) } == "unsupported")
        }

        @Test func swipesWithDragEventsAndRefusesWhenCovered() async throws {
            var harness = Harness(makeNode(1, "sn:column", children: [makeNode(2, "zstack", ["listens": ["drag"]])]))
            harness.frames[2] = buttonFrame
            var events: Array<String> = []
            _ = try await harness.input { events.append("\($0) \($1)") }.swipe(harness.node(2), direction: "left", distance: nil)
            #expect(events == ["2 drag", "2 drag"])
            harness.surface.controls = [FakeControl(buttonFrame, isReachable: false)]
            #expect(await code { try await harness.input().swipe(harness.node(2), direction: "left", distance: nil) } == "covered")
        }
    }

    struct DevtoolsCompactTreeTests {
        @Test func keepsTextAndTheNodesAUserActsOn() {
            let toggle = makeNode(4, "input", ["type": "checkbox", "checked": true], children: [words(5, "Milk")])
            let root = makeNode(
                1, "sn:column",
                children: [
                    makeNode(2, "sn:row", children: [words(3, "Groceries")]),
                    toggle,
                    makeNode(6, "button", ["disabled": true, "testid": "add"], children: [words(7, "Add")]),
                    makeNode(8, "zstack", ["hidden": true], children: [words(9, "Secret")]),
                ])
            #expect(
                InspectorTree.compact(of: root, depth: nil) == [
                    ["id": 3, "text": "Groceries"],
                    [
                        "id": 4, "name": "input", "label": "Milk", "interactive": true, "checked": true,
                        "children": [["id": 5, "text": "Milk"]],
                    ],
                    [
                        "id": 6, "name": "button", "label": "Add", "testid": "add", "interactive": true, "disabled": true,
                        "children": [["id": 7, "text": "Add"]],
                    ],
                ])
        }

        @Test func collapsesTabsThatArentSelected() {
            let root = makeNode(
                1, "sn-tabs", ["selection": "b"],
                children: [
                    makeNode(2, "sn-tab", ["value": "a", "a11ylabel": "First"], children: [words(3, "Hidden")]),
                    makeNode(4, "sn-tab", ["value": "b"], children: [words(5, "Shown")]),
                ])
            #expect(
                InspectorTree.compact(of: root, depth: nil) == [
                    ["id": 2, "name": "sn-tab", "label": "First", "selected": false], ["id": 5, "text": "Shown"],
                ])
        }
    }
#endif
