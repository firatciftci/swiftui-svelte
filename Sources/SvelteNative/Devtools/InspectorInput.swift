#if DEBUG
    import CoreGraphics
    import Foundation

    enum InspectorInput {
        static func tap(_ node: Node, in runtime: SvelteRuntime) throws(InspectorError) -> JSONValue {
            if node.listens(to: "tap") {
                let frame = try Inspector.frame(of: node)
                let point = CGPoint(x: frame.width / 2, y: frame.height / 2)
                runtime.dispatch(node.id, "tap", Gestures.point(point))
                return result(node, point: point)
            }
            guard node.name == "btn" else { throw .unsupported("\(describe(node)) does not handle taps.") }
            runtime.dispatch(node.id, "click")
            return result(node, point: nil)
        }

        static func type(_ node: Node, text: String, submit: Bool, in runtime: SvelteRuntime) throws(InspectorError) -> JSONValue {
            guard Keys.inputs.contains(node.name) else { throw .unsupported("\(describe(node)) does not accept text.") }
            runtime.sendInput(node.id, text)
            if submit { runtime.submit(node.id) }
            return result(node, path: "binding")
        }

        static func key(_ name: String, on node: Node, in runtime: SvelteRuntime) throws(InspectorError) -> JSONValue {
            guard Keys.key(name) != nil else { throw .invalid("\(name) is not a key name.") }
            if name == "return", Keys.inputs.contains(node.name) {
                runtime.submit(node.id)
            } else if node.listens(to: "keypress") {
                let payload: JSONValue = [
                    "key": .string(name), "characters": .string(name.count == 1 ? name : ""), "modifiers": [], "phase": "down",
                ]
                runtime.dispatch(node.id, "keypress", payload)
            } else {
                throw .unsupported("\(describe(node)) does not handle the \(name) key.")
            }
            return result(node)
        }

        static func scroll(
            _ node: Node, dx: Double?, dy: Double?, edge: String?, in runtime: SvelteRuntime
        ) throws(InspectorError) -> JSONValue {
            guard node.name == "scrollview" else { throw .unsupported("\(describe(node)) is not a scroll view.") }
            guard let edge else {
                guard dx == nil, dy == nil else {
                    throw .unsupported(
                        "Relative scrolling needs the current offset, which the native scroll view does not report. Use to: top or bottom.")
                }
                throw .invalid("A scroll needs to, dx, or dy.")
            }
            guard edge == "top" || edge == "bottom" else { throw .invalid("to must be top or bottom.") }
            runtime.invoke(node.id, "scrollTo", "{\"edge\":\"\(edge)\"}")
            return result(node, path: "native")
        }

        static func swipe(
            _ node: Node, direction: String, distance: Double?, in runtime: SvelteRuntime
        ) throws(InspectorError) -> JSONValue {
            guard node.listens(to: "drag") else { throw .unsupported("\(describe(node)) does not handle drags, so it cannot be swiped.") }
            let unit: CGVector
            switch direction {
            case "right": unit = CGVector(dx: 1, dy: 0)
            case "left": unit = CGVector(dx: -1, dy: 0)
            case "down": unit = CGVector(dx: 0, dy: 1)
            case "up": unit = CGVector(dx: 0, dy: -1)
            default: throw .invalid("\(direction) is not a direction.")
            }
            let frame = try Inspector.frame(of: node)
            let extent = unit.dx == 0 ? frame.height : frame.width
            let length = distance ?? extent / 2
            let center = CGPoint(x: frame.width / 2, y: frame.height / 2)
            let halfX = unit.dx * length / 2
            let halfY = unit.dy * length / 2
            let start = CGPoint(x: center.x - halfX, y: center.y - halfY)
            let end = CGPoint(x: center.x + halfX, y: center.y + halfY)
            let translation = CGSize(width: 2 * halfX, height: 2 * halfY)
            runtime.dispatch(node.id, "drag", drag("changed", at: center, from: start, to: end, translation: translation))
            runtime.dispatch(node.id, "drag", drag("ended", at: end, from: start, to: end, translation: translation))
            return result(node, path: "handler")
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

        private static func result(_ node: Node, path: String = "handler", point: CGPoint? = nil) -> JSONValue {
            var fields: [String: JSONValue] = ["path": .string(path), "node": InspectorTree.summary(of: node)]
            if let point { fields["point"] = Gestures.point(point) }
            return .object(fields)
        }

        private static func describe(_ node: Node) -> String {
            node.name.isEmpty ? "Node \(node.id)" : "\(node.name) \(node.id)"
        }
    }
#endif
