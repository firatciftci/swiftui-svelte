import Foundation
import Testing

@testable import SvelteNative

struct HydrationTests {
    private static let snapshot = #"[7,"sn:column",7,"span",7,"value",0,1,6,1,8,1,0,2,0,1,2,"a",1,3,1,0,1,-4,"snap"]"#

    private static func script(adopting record: String = #"2, 0, 1, 2, "a", 1, 3, 1, 0, 1, -4, "live""#) -> String {
        """
        globalThis.events = [];
        globalThis.__svelteMount = (id, name, json) => {
          globalThis.mountJSON = json;
          const { hydrate } = JSON.parse(json);
          const batch = (root, opcode) => JSON.stringify([0, root, 6, id, 7, "sn:column", 7, "span", 7, "value", opcode, root, 0, \(record)]);
          if (hydrate == null) {
            __nativeCommit(batch(1, 1));
            return;
          }
          setTimeout(() => __nativeCommit(batch(hydrate, 8)), 0);
        };
        globalThis.__svelteDispatch = (id, type) => events.push(`${id}:${type}`);
        """
    }

    private static func runtime(
        script: String = script(), header: (Int) -> String = { header(bytes: $0) }, storage: [String: String] = [:]
    ) throws -> SvelteRuntime {
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let bundle = directory.appending(path: "app.js")
        try script.write(to: bundle, atomically: true, encoding: .utf8)
        let lines = [header(script.utf8.count), snapshot].joined(separator: "\n")
        try lines.write(to: Snapshot.file(beside: bundle), atomically: true, encoding: .utf8)
        let name = UUID().uuidString
        let defaults = UserDefaults(suiteName: LocalStorage.domain(for: name))
        for (key, value) in storage { defaults?.set(value, forKey: key) }
        return SvelteRuntime(source: .bundle(bundle), storage: name)
    }

    private static func header(
        bytes: Int, component: String = "default", props: String = "{}", storage: String = "{}"
    ) -> String {
        #"{"format":1,"protocol":6,"component":"\#(component)","props":\#(props),"bundle":{"bytes":\#(bytes)},"storage":\#(storage),"keys":[],"variants":[{}]}"#
    }

    private func events(_ runtime: SvelteRuntime) -> String? {
        runtime.evaluate { $0.evaluateScript("events.join(' ')")?.toString() ?? "" }
    }

    @Test func showsTheSnapshotBeforeTheBundleLoadsAndKeepsItsNodes() async throws {
        let runtime = try Self.runtime()
        let id = runtime.mount("default", props: "{}", actions: [:])
        #expect(runtime.loads == 0)
        #expect(runtime.store.isHydrating)
        #expect(runtime.store.root(for: id)?.children.first?.name == "sn:column")
        let shown = (1...4).map { runtime.store.node($0) }
        #expect(runtime.store.node(4)?.text == "snap")
        try await eventually { runtime.store.node(4)?.text == "live" }
        #expect(!runtime.store.isHydrating)
        #expect((1...4).allSatisfy { runtime.store.node($0) === shown[$0 - 1] })
        let json = runtime.evaluate { $0.evaluateScript("mountJSON")?.toString() ?? "" }
        #expect(json == #"{"props":{},"actions":[],"hydrate":1}"#)
    }

    @Test func deliversEventsThatArriveBeforeHydration() async throws {
        let runtime = try Self.runtime()
        _ = runtime.mount("default", props: "{}", actions: [:])
        runtime.dispatch(3, "click")
        try await eventually { runtime.store.node(4)?.text == "live" }
        runtime.settle()
        #expect(events(runtime) == "3:click")
    }

    @Test func dropsEventsForNodesThatTheBundleBuiltAgain() async throws {
        let runtime = try Self.runtime(script: Self.script(adopting: #"2, 0, 1, 2, "a", 1, 3, 0, 0, 1, -4, "live""#))
        _ = runtime.mount("default", props: "{}", actions: [:])
        let prerendered = runtime.store.node(3)
        runtime.dispatch(3, "click")
        try await eventually { runtime.store.node(4)?.text == "live" }
        runtime.settle()
        #expect(runtime.store.node(3)?.name == "sn:column")
        #expect(runtime.store.node(3) !== prerendered)
        #expect(events(runtime)?.isEmpty == true)
    }

    @Test func keepsAValueThatTheUserEditedBeforeHydration() async throws {
        let runtime = try Self.runtime()
        _ = runtime.mount("default", props: "{}", actions: [:])
        let field = try #require(runtime.store.node(2))
        runtime.edit(field, "value", to: "typed", event: "change")
        try await eventually { runtime.store.node(4)?.text == "live" }
        runtime.settle()
        #expect(runtime.store.node(2)?.attributes["value"] == .string("typed"))
        #expect(events(runtime) == "2:change")
    }

    @Test(arguments: ["bundle", "component", "props", "storage"])
    func loadsAtOnceWhenTheSnapshotDoesNotApply(_ difference: String) async throws {
        let header = { (bytes: Int) in
            switch difference {
            case "bundle": Self.header(bytes: bytes + 1)
            case "component": Self.header(bytes: bytes, component: "other")
            case "props": Self.header(bytes: bytes, props: #"{"title":"Hi"}"#)
            default: Self.header(bytes: bytes, storage: #"{"todos":[null]}"#)
            }
        }
        let runtime = try Self.runtime(header: header, storage: ["todos": "[]"])
        let id = runtime.mount("default", props: "{}", actions: [:])
        #expect(!runtime.store.isHydrating)
        #expect(runtime.store.root(for: id) == nil)
        try await eventually { runtime.store.node(4)?.text == "live" }
        let json = runtime.evaluate { $0.evaluateScript("mountJSON")?.toString() ?? "" }
        #expect(json == #"{"props":{},"actions":[]}"#)
    }

    @Test func dropsTheSnapshotWhenItsMountGoesAway() throws {
        let runtime = try Self.runtime()
        let id = runtime.mount("default", props: "{}", actions: [:])
        runtime.dispatch(3, "click")
        runtime.unmount(id)
        #expect(!runtime.store.isHydrating)
        #expect(runtime.store.root(for: id) == nil)
        #expect(runtime.held.isEmpty)
    }

    @Test func picksTheVariantForTheEnvironmentAndTheLocalization() throws {
        let header =
            #"{"format":1,"protocol":6,"component":"default","props":{},"bundle":{"bytes":0},"storage":{},"keys":["colorScheme","localization"],"variants":[{"colorScheme":"light","localization":"en"},{"colorScheme":"dark","localization":"en"},{"colorScheme":"dark","localization":"ar"}]}"#
        let snapshot = try #require(Snapshot([header, "light", "dark", "dark ar"].joined(separator: "\n"), bundleBytes: 0, storage: [:]))
        let dark: [String: JSONValue] = ["colorScheme": "dark"]
        #expect(snapshot.commit(for: "default", props: .object([:]), environment: dark, localization: "en") == "dark")
        #expect(snapshot.commit(for: "default", props: .object([:]), environment: dark, localization: "en-GB") == "dark")
        #expect(snapshot.commit(for: "default", props: .object([:]), environment: dark, localization: "ar") == "dark ar")
        #expect(snapshot.commit(for: "default", props: .object([:]), environment: ["colorScheme": "light"], localization: "ar") == nil)
        #expect(snapshot.commit(for: "default", props: .object([:]), environment: dark, localization: "fr") == nil)
    }
}
