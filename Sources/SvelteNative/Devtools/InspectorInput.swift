#if DEBUG
    import CoreGraphics
    import Foundation

    struct InspectorInput {
        let roots: Array<Node>
        let surface: any InputSurface
        let measure: (Node, Array<Node>) async -> CGRect?
        let node: (Int) -> Node?
        let dispatch: (Int, String, JSONValue) -> Void

        func tap(_ target: Node) async throws(InspectorError) -> JSONValue {
            try checkReach(target)
            await surface.settle()
            guard let frame = await measure(target, ancestors(of: target)) else {
                let label = InspectorTree.label(of: target)
                try activate(label: label.isEmpty ? nil : label, identifier: target.attributes["testid"]?.string, of: target)
                return result(target, path: "accessibility")
            }
            let center = CGPoint(x: frame.midX, y: frame.midY)
            let element = try InspectorTarget.element(
                for: frame, of: target, among: surface.elements(probing: center), in: surface.bounds)
            if let element, element.activate() { return result(target, path: "accessibility") }
            guard target.listens(to: "tap") else {
                throw .unsupported("\(InspectorTarget.describe(target)) has no control to activate and no tap handler.")
            }
            let point = CGPoint(x: frame.width / 2, y: frame.height / 2)
            dispatch(target.id, "tap", Gestures.point(point))
            return result(target, path: "handler", point: point)
        }

        func tap(label: String?, identifier: String?) async throws(InspectorError) -> JSONValue {
            await surface.settle()
            try activate(label: label, identifier: identifier, of: nil)
            return ["path": "accessibility", "label": label.map(JSONValue.string) ?? .null]
        }

        func type(_ target: Node, text: String, submit: Bool) async throws(InspectorError) -> JSONValue {
            guard Self.acceptsText(target) else {
                throw .unsupported("\(InspectorTarget.describe(target)) doesn't accept text.")
            }
            let input = try await field(of: target)
            guard input.focus() else { throw .failed("\(InspectorTarget.describe(target)) didn't take focus.") }
            input.insert(text)
            if submit { input.insert("\n") }
            return result(target, path: "keyboard")
        }

        func key(_ name: String, on target: Node?) async throws(InspectorError) -> JSONValue {
            guard Keys.key(name) != nil else { throw .invalid("\(name) is not a key name.") }
            if let target { try checkReach(target) }
            let edit = Self.edit(for: name)
            if let edit, let input = try await input(for: target) {
                edit(input)
                return target.map { result($0, path: "keyboard") } ?? ["path": "keyboard"]
            }
            guard let receiver = target ?? focused() else { throw .failed("No node has focus. Pass a target.") }
            guard receiver.listens(to: "keypress") else {
                throw .unsupported("\(InspectorTarget.describe(receiver)) doesn't handle the \(name) key.")
            }
            let payload: JSONValue = [
                "key": .string(name), "characters": .string(name.count == 1 ? name : ""), "modifiers": [], "phase": "down",
            ]
            dispatch(receiver.id, "keypress", payload)
            return result(receiver)
        }

        func swipe(_ target: Node, direction: String, distance: Double?) async throws(InspectorError) -> JSONValue {
            guard target.listens(to: "drag") else {
                throw .unsupported("\(InspectorTarget.describe(target)) doesn't handle drags, so it can't be swiped.")
            }
            let unit: CGVector
            switch direction {
            case "right": unit = CGVector(dx: 1, dy: 0)
            case "left": unit = CGVector(dx: -1, dy: 0)
            case "down": unit = CGVector(dx: 0, dy: 1)
            case "up": unit = CGVector(dx: 0, dy: -1)
            default: throw .invalid("\(direction) is not a direction.")
            }
            try checkReach(target)
            await surface.settle()
            guard let frame = await measure(target, ancestors(of: target)) else {
                throw .failed("\(InspectorTarget.describe(target)) has no frame.")
            }
            let center = CGPoint(x: frame.midX, y: frame.midY)
            _ = try InspectorTarget.element(for: frame, of: target, among: surface.elements(probing: center), in: surface.bounds)
            let extent = unit.dx == 0 ? frame.height : frame.width
            let length = distance ?? extent / 2
            let middle = CGPoint(x: frame.width / 2, y: frame.height / 2)
            let start = CGPoint(x: middle.x - unit.dx * length / 2, y: middle.y - unit.dy * length / 2)
            let end = CGPoint(x: middle.x + unit.dx * length / 2, y: middle.y + unit.dy * length / 2)
            let translation = CGSize(width: end.x - start.x, height: end.y - start.y)
            dispatch(target.id, "drag", Self.drag("changed", at: middle, from: start, to: end, translation: translation))
            dispatch(target.id, "drag", Self.drag("ended", at: end, from: start, to: end, translation: translation))
            return result(target, path: "handler")
        }

        private func checkReach(_ target: Node) throws(InspectorError) {
            let chain = ancestors(of: target)
            try InspectorTarget.check(target, ancestors: chain)
            try InspectorTarget.checkModal(target, ancestors: chain, among: InspectorTree.flatten(roots))
        }

        func ancestors(of target: Node) -> Array<Node> {
            var chain: Array<Node> = []
            var current = target.parentID.flatMap(node)
            while let ancestor = current {
                chain.append(ancestor)
                current = ancestor.parentID.flatMap(node)
            }
            return chain
        }

        private func activate(label: String?, identifier: String?, of target: Node?) throws(InspectorError) {
            let subject = target.map(InspectorTarget.describe) ?? "The control"
            guard label != nil || identifier != nil,
                let element = InspectorTarget.element(labeled: label, identifier: identifier, among: surface.elements(probing: nil))
            else {
                throw .notFound(
                    target.map { "\(InspectorTarget.describe($0)) has no frame, and no control on screen has its label." }
                        ?? "No node matches the selector, and no control on screen has that label or test id.")
            }
            guard element.isEnabled else { throw .disabled("\(subject) is disabled, so a user can't act on it.") }
            guard element.activate() else { throw .unsupported("\(subject) didn't respond to activation.") }
        }

        private func field(of target: Node) async throws(InspectorError) -> TextInput {
            try checkReach(target)
            await surface.settle()
            let frame = await measure(target, ancestors(of: target))
            if let frame, !surface.bounds.contains(CGPoint(x: frame.midX, y: frame.midY)) {
                throw .offscreen("\(InspectorTarget.describe(target)) is off screen. Scroll it into view first.")
            }
            let attributes = target.attributes
            let placeholder = attributes["placeholder"]?.string ?? attributes["prompt"]?.string
            guard let input = surface.textInput(covering: frame, placeholder: placeholder) else {
                throw .unsupported("\(InspectorTarget.describe(target)) has no native text field on screen.")
            }
            guard input.isReachable else {
                throw .covered("\(InspectorTarget.describe(target)) is covered, so a tap would land on another view.")
            }
            guard input.isEnabled else { throw .disabled("\(InspectorTarget.describe(target)) is disabled.") }
            return input
        }

        private func input(for target: Node?) async throws(InspectorError) -> TextInput? {
            guard let target else { return surface.focusedInput() }
            guard Keys.inputs.contains(target.name) else { return nil }
            let input = try await field(of: target)
            guard input.focus() else { throw .failed("\(InspectorTarget.describe(target)) didn't take focus.") }
            return input
        }

        private func focused() -> Node? {
            InspectorTree.flatten(roots).first(where: \.isFocused)
        }

        private static let fixedInputs: Set<String> = [
            "checkbox", "radio", "range", "color", "date", "time", "datetime-local", "month", "week", "file",
        ]

        private static func acceptsText(_ node: Node) -> Bool {
            guard Keys.inputs.contains(node.name) else { return false }
            return node.name != "input" || !fixedInputs.contains(node.attributes["type"]?.string ?? "")
        }

        private static func edit(for key: String) -> ((TextInput) -> Void)? {
            switch key {
            case "return": { $0.insert("\n") }
            case "delete": { $0.deleteBackward() }
            case let character where character.count == 1: { $0.insert(character) }
            default: nil
            }
        }

        private static func drag(
            _ phase: String, at location: CGPoint, from start: CGPoint, to end: CGPoint, translation: CGSize
        ) -> JSONValue {
            [
                "phase": .string(phase),
                "location": Gestures.point(location),
                "start": Gestures.point(start),
                "translation": Gestures.vector(translation),
                "velocity": Gestures.vector(.zero),
                "predictedEnd": Gestures.point(end),
            ]
        }

        private func result(_ target: Node, path: String = "handler", point: CGPoint? = nil) -> JSONValue {
            var fields: [String: JSONValue] = ["path": .string(path), "node": InspectorTree.summary(of: target)]
            if let point { fields["point"] = Gestures.point(point) }
            return .object(fields)
        }
    }
#endif
