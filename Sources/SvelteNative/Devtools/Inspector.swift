#if DEBUG
    import CoreGraphics
    import Foundation

    #if canImport(UIKit)
        import UIKit
    #endif

    struct InspectorRequest: Decodable {
        let op: String
        let root: InspectorSelector?
        let depth: Int?
        let selector: InspectorSelector?
        let all: Bool?
        let target: InspectorSelector?
        let scale: Double?
        let text: String?
        let submit: Bool?
        let key: String?
        let dx: Double?
        let dy: Double?
        let to: String?
        let direction: String?
        let distance: Double?
    }

    enum Inspector {
        private static let layoutNames: Set<String> = [
            "width", "height", "minwidth", "maxwidth", "idealwidth", "minheight", "maxheight", "idealheight", "padding", "margin", "border",
            "boxsizing", "framealignment", "aspectratio", "fixedsize", "offset", "containerrelativeframe", "spacing", "alignment",
        ]

        private static let layoutNotes: Array<String> = [
            "SwiftUI does not expose the size proposal that each parent offered, so proposal is null.",
            "Only the global frame (x, y, width, and height) is measured. The proposed, intrinsic, and ideal sizes are not.",
            "A node has no frame until it is measured. The first frame-based request enables measurement and fails, so retry it after the next frame.",
            "Padding, margin, and spacing are the authored values, not the resolved layout values.",
        ]

        static func reply(to json: String, in runtime: SvelteRuntime) -> String {
            let outcome: Result<JSONValue, InspectorError>
            do {
                let request = try JSONDecoder().decode(InspectorRequest.self, from: Data(json.utf8))
                outcome = .success(try run(request, in: runtime))
            } catch let error as InspectorError {
                outcome = .failure(error)
            } catch {
                outcome = .failure(.invalid(error.localizedDescription))
            }
            return InspectorReply.encode(outcome)
        }

        static func frame(of node: Node) throws(InspectorError) -> CGRect {
            if let frame = node.frame { return frame }
            node.isMeasured = true
            throw .failed("Node \(node.id) has no measured frame yet. Retry after the next frame.")
        }

        private static func run(_ request: InspectorRequest, in runtime: SvelteRuntime) throws(InspectorError) -> JSONValue {
            let roots = runtime.store.roots.sorted { $0.key < $1.key }.map(\.value)
            switch request.op {
            case "tree":
                var starts = roots
                if let root = request.root { starts = [try root.resolve(in: roots)] }
                return ["roots": .array(starts.map { InspectorTree.tree(of: $0, depth: request.depth) })]
            case "find":
                let selector = try required(request.selector, "a selector")
                let matches = try selector.found(in: roots, all: request.all == true)
                return ["matches": .array(matches.map(InspectorTree.summary))]
            case "screenshot":
                var region: CGRect?
                if let target = request.target { region = try frame(of: target.resolve(in: roots)) }
                return try InspectorScreenshot.capture(region: region, scale: request.scale)
            case "tap":
                return try InspectorInput.tap(try required(request.target, "a target").resolve(in: roots), in: runtime)
            case "type":
                let node = try required(request.target, "a target").resolve(in: roots)
                return try InspectorInput.type(node, text: required(request.text, "text"), submit: request.submit == true, in: runtime)
            case "key":
                let name = try required(request.key, "a key")
                let node: Node
                if let target = request.target { node = try target.resolve(in: roots) } else { node = try focused(in: roots) }
                return try InspectorInput.key(name, on: node, in: runtime)
            case "scroll":
                let node = try required(request.target, "a target").resolve(in: roots)
                return try InspectorInput.scroll(node, dx: request.dx, dy: request.dy, edge: request.to, in: runtime)
            case "swipe":
                let node = try required(request.target, "a target").resolve(in: roots)
                return try InspectorInput.swipe(
                    node, direction: required(request.direction, "a direction"), distance: request.distance, in: runtime)
            case "layout":
                return layout(try required(request.target, "a target").resolve(in: roots), in: runtime)
            case "environment":
                return environment(runtime)
            default:
                throw .invalid("\(request.op) is not an op the native inspector handles.")
            }
        }

        private static func required<Value>(_ value: Value?, _ name: String) throws(InspectorError) -> Value {
            guard let value else { throw .invalid("This op needs \(name).") }
            return value
        }

        private static func focused(in roots: Array<Node>) throws(InspectorError) -> Node {
            guard let node = InspectorTree.flatten(roots).first(where: \.isFocused) else {
                throw .failed("No node has focus. Pass a target.")
            }
            return node
        }

        private static func layout(_ node: Node, in runtime: SvelteRuntime) -> JSONValue {
            var chain: Array<JSONValue> = []
            var current: Node? = node
            while let ancestor = current {
                chain.append(InspectorTree.summary(of: ancestor))
                current = ancestor.parentID.flatMap(runtime.store.node)
            }
            var summary = InspectorTree.summary(of: node)
            if case var .object(fields) = summary {
                fields["attributes"] = .object(node.attributes.filter { layoutNames.contains($0.key) })
                summary = .object(fields)
            }
            return [
                "node": summary,
                "chain": .array(chain),
                "proposal": .null,
                "notes": .array(layoutNotes.map(JSONValue.string)),
            ]
        }

        private static func environment(_ runtime: SvelteRuntime) -> JSONValue {
            let version = ProcessInfo.processInfo.operatingSystemVersion
            return [
                "platform": runtime.environment["platform"] ?? .null,
                "osVersion": .string("\(version.majorVersion).\(version.minorVersion).\(version.patchVersion)"),
                "device": .string(device),
                "appVersion": optional(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String),
                "bundleVersion": optional(runtime.bundleIdentity?.version),
                "bundleProtocol": runtime.bundleIdentity.map { JSONValue($0.protocolVersion) } ?? .null,
                "colorScheme": runtime.environment["colorScheme"] ?? .null,
                "screen": InspectorScreenshot.screen,
            ]
        }

        private static var device: String {
            #if canImport(UIKit)
                UIDevice.current.model
            #else
                "Mac"
            #endif
        }

        private static func optional(_ value: String?) -> JSONValue {
            value.map(JSONValue.string) ?? .null
        }
    }
#endif
