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
        let full: Bool?
        let selector: InspectorSelector?
        let all: Bool?
        let target: InspectorSelector?
        let scale: Double?
        let text: String?
        let submit: Bool?
        let key: String?
        let to: String?
        let direction: String?
        let distance: Double?
        let enabled: Bool?
        let appearance: String?
        let textSize: String?
        let locale: String?
    }

    enum Inspector {
        private static let layoutNames: Set<String> = [
            "width", "height", "minwidth", "maxwidth", "idealwidth", "minheight", "maxheight", "idealheight", "padding", "margin", "border",
            "boxsizing", "framealignment", "aspectratio", "fixedsize", "offset", "containerrelativeframe", "spacing", "alignment",
        ]

        private static let layoutNotes: Array<String> = [
            "SwiftUI does not expose the size proposal that each parent offered, so proposal is null.",
            "Only the global frame (x, y, width, and height) is measured. The proposed, intrinsic, and ideal sizes are not.",
            "Padding, margin, and spacing are the authored values, not the resolved layout values.",
        ]

        private static let unplaced: Set<String> = [
            "alert", "confirmationdialog", "contextmenu", "sn-menu", "sn-swipe-actions", "sn-toolbar",
        ]

        static func reply(to json: String, in runtime: SvelteRuntime) async -> String {
            let outcome: Result<JSONValue, InspectorError>
            do {
                let request = try JSONDecoder().decode(InspectorRequest.self, from: Data(json.utf8))
                if appOps.contains(request.op) { return try await askApp(json, in: runtime) }
                outcome = .success(try await run(request, in: runtime))
            } catch let error as InspectorError {
                outcome = .failure(error)
            } catch {
                outcome = .failure(.invalid(error.localizedDescription))
            }
            return InspectorReply.encode(outcome)
        }

        static func measuredFrame(of node: Node, ancestors: Array<Node>) async -> CGRect? {
            if node.kind == .text, let index = ancestors.firstIndex(where: { $0.kind == .element }) {
                return await measuredFrame(of: ancestors[index], ancestors: Array(ancestors.dropFirst(index + 1)))
            }
            if let frame = node.frame { return frame }
            guard !ancestors.contains(where: { unplaced.contains($0.name) }) else { return nil }
            node.isMeasured = true
            for _ in 0..<30 {
                try? await Task.sleep(for: .milliseconds(16))
                if let frame = node.frame { return frame }
            }
            return nil
        }

        private static func input(_ roots: Array<Node>, _ runtime: SvelteRuntime) throws(InspectorError) -> InspectorInput {
            #if canImport(UIKit)
                guard let window = WindowSurface.keyWindow else { throw .failed("The app has no window.") }
                let store = runtime.store
                return InspectorInput(
                    roots: roots,
                    surface: WindowSurface(window: window),
                    measure: measuredFrame,
                    node: { store.node($0) },
                    dispatch: { runtime.dispatch($0, $1, $2) }
                )
            #else
                throw .unsupported("Input needs UIKit, so it isn't available in a macOS app.")
            #endif
        }

        private static func drive(
            _ driver: InspectorInput, _ request: InspectorRequest, _ roots: Array<Node>
        ) async throws(InspectorError) -> JSONValue {
            switch request.op {
            case "tap":
                let selector = try required(request.target, "a target")
                guard let node = try selector.found(in: roots, all: false).first else {
                    return try await driver.tap(label: selector.label ?? selector.text, identifier: selector.testid)
                }
                return try await driver.tap(node)
            case "type":
                let node = try required(request.target, "a target").resolve(in: roots)
                return try await driver.type(node, text: required(request.text, "text"), submit: request.submit == true)
            case "key":
                let node = try request.target.map { selector throws(InspectorError) in try selector.resolve(in: roots) }
                return try await driver.key(required(request.key, "a key"), on: node)
            default:
                let node = try required(request.target, "a target").resolve(in: roots)
                return try await driver.swipe(node, direction: required(request.direction, "a direction"), distance: request.distance)
            }
        }

        private static func run(_ request: InspectorRequest, in runtime: SvelteRuntime) async throws(InspectorError) -> JSONValue {
            let roots = runtime.store.roots.sorted { $0.key < $1.key }.map(\.value)
            switch request.op {
            case "tree":
                var starts = roots
                if let root = request.root { starts = [try root.resolve(in: roots)] }
                if request.full == true { return ["roots": .array(starts.map { InspectorTree.tree(of: $0, depth: request.depth) })] }
                return ["roots": .array(starts.flatMap { InspectorTree.compact(of: $0, depth: request.depth) })]
            case "find":
                let selector = try required(request.selector, "a selector")
                let matches = try selector.found(in: roots, all: request.all == true)
                return ["matches": .array(matches.map(InspectorTree.summary))]
            case "screenshot":
                var region: CGRect?
                if let target = request.target {
                    let node = try target.resolve(in: roots)
                    region = await measuredFrame(of: node, ancestors: [])
                    if region == nil { throw .failed("\(InspectorTarget.describe(node)) has no frame.") }
                }
                return try InspectorScreenshot.capture(region: region, scale: request.scale)
            case "tap", "type", "key", "swipe":
                let driver = try input(roots, runtime)
                let result = try await drive(driver, request, roots)
                await driver.surface.settle()
                guard case var .object(fields) = result, case let .object(summary) = fields["node"],
                    let node = summary["id"]?.integer.flatMap(runtime.store.node)
                else { return result }
                fields["node"] = InspectorTree.summary(of: node)
                return .object(fields)
            case "scroll":
                return try scroll(required(request.target, "a target").resolve(in: roots), to: request.to, in: runtime)
            case "layout":
                return await layout(try required(request.target, "a target").resolve(in: roots), in: runtime)
            case "environment":
                return environment(runtime)
            case "prefer":
                let expected = try InspectorPreferences.apply(request, to: runtime)
                for _ in 0..<30 where expected.contains(where: { runtime.environment[$0.key] != $0.value }) {
                    try? await Task.sleep(for: .milliseconds(16))
                }
                #if canImport(UIKit)
                    if let window = WindowSurface.keyWindow { await WindowSurface(window: window).settle() }
                #endif
                return environment(runtime)
            case "animations":
                runtime.devtools.areAnimationsFrozen = request.enabled == false
                return ["animations": .bool(request.enabled != false)]
            default:
                throw .invalid("\(request.op) is not an op the native inspector handles.")
            }
        }

        private static let appOps: Set<String> = ["logs", "clock", "perf"]

        private static func askApp(_ json: String, in runtime: SvelteRuntime) async throws(InspectorError) -> String {
            guard runtime.engine.sync({ $0.has("__svelteDevtoolsAsk") }) else {
                throw .unsupported(
                    "This app's bundle has no devtools handlers. Build it with svelteNative({ devtools: true }) or run the dev server.")
            }
            let id = runtime.devtools.nextRequest
            runtime.devtools.nextRequest += 1
            return await withCheckedContinuation { continuation in
                runtime.devtools.replies[id] = continuation
                runtime.call("__svelteDevtoolsAsk", [JSONValue(id), .string(json)], waits: false)
            }
        }

        private static func required<Value>(_ value: Value?, _ name: String) throws(InspectorError) -> Value {
            guard let value else { throw .invalid("This op needs \(name).") }
            return value
        }

        private static func scroll(_ node: Node, to edge: String?, in runtime: SvelteRuntime) throws(InspectorError) -> JSONValue {
            guard node.name == "scrollview" || node.name == "sn-list" else {
                throw .unsupported("\(InspectorTarget.describe(node)) is not a scroll view.")
            }
            guard let edge, edge == "top" || edge == "bottom" else { throw .invalid("to must be top or bottom.") }
            runtime.invoke(node.id, "scrollTo", "{\"edge\":\"\(edge)\"}")
            return ["path": "native", "node": InspectorTree.summary(of: node)]
        }

        private static func layout(_ node: Node, in runtime: SvelteRuntime) async -> JSONValue {
            var ancestors: Array<Node> = []
            var current = node.parentID.flatMap(runtime.store.node)
            while let ancestor = current {
                ancestors.append(ancestor)
                current = ancestor.parentID.flatMap(runtime.store.node)
            }
            for ancestor in ancestors where ancestor.kind == .element { ancestor.isMeasured = true }
            _ = await measuredFrame(of: node, ancestors: ancestors)
            var summary = InspectorTree.summary(of: node)
            if case var .object(fields) = summary {
                fields["attributes"] = .object(node.attributes.filter { layoutNames.contains($0.key) })
                summary = .object(fields)
            }
            return [
                "node": summary,
                "chain": .array(([node] + ancestors).map(InspectorTree.summary)),
                "proposal": .null,
                "notes": .array(layoutNotes.map(JSONValue.string)),
            ]
        }

        private static func environment(_ runtime: SvelteRuntime) -> JSONValue {
            let version = ProcessInfo.processInfo.operatingSystemVersion
            let current = runtime.environment
            return [
                "platform": current["platform"] ?? .null,
                "osVersion": .string("\(version.majorVersion).\(version.minorVersion).\(version.patchVersion)"),
                "device": .string(device),
                "appVersion": optional(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String),
                "bundleVersion": optional(runtime.bundleIdentity?.version),
                "bundleProtocol": runtime.bundleIdentity.map { JSONValue($0.protocolVersion) } ?? .null,
                "colorScheme": current["colorScheme"] ?? .null,
                "dynamicTypeSize": current["dynamicTypeSize"] ?? .null,
                "locale": current["locale"] ?? .null,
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

    extension SvelteRuntime {
        @_spi(Diagnostics) public func inspect(_ json: String) async -> String {
            await Inspector.reply(to: json, in: self)
        }

        func inspect(_ request: Int, _ json: String) {
            Task { [weak self] in
                guard let self else { return }
                let reply = await Inspector.reply(to: json, in: self)
                call("__svelteInspectReply", [JSONValue(request), .string(reply)], waits: false)
            }
        }
    }
#endif
