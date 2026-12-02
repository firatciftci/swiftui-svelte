import Foundation
import QuartzCore
import Testing

@testable import SvelteNative

private func milliseconds(_ body: () -> Void) -> Double {
    let start = CACurrentMediaTime()
    body()
    return (CACurrentMediaTime() - start) * 1000
}

private func waits(on runtime: SvelteRuntime, during body: () -> Void) -> Int {
    let before = runtime.engine.thread.waits.load(ordering: .relaxed)
    body()
    return runtime.engine.thread.waits.load(ordering: .relaxed) - before
}

private let busy = "const busy = (ms) => { const end = Date.now() + ms; while (Date.now() < end) {} };\n"

private struct Gate {
    static let script = """
        const gate = () => { const end = Date.now() + 60000; while (!__nativeStorageLoad().includes("open") && Date.now() < end) {} };

        """
    let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
    var name: String { SvelteRuntime.storageName(for: .bundle(url)) }

    func open() {
        UserDefaults.standard.setPersistentDomain(["gate": "open"], forName: LocalStorage.domain(for: name))
    }

    func close() {
        SvelteRuntime.clearStorage(name)
    }
}

struct MainThreadTests {
    @Test func startsWithoutWaitingForTheBundleToEvaluate() async throws {
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try (busy + "busy(300);\n" + mountScript).write(to: url, atomically: true, encoding: .utf8)
        let runtime = SvelteRuntime(source: .bundle(url))
        let waited = waits(on: runtime) { _ = runtime.mount("default", props: "{}", actions: [:]) }
        #expect(waited == 0)
        #expect(runtime.loads == 0)
        #expect(runtime.store.node(2) == nil)
        try await eventually { runtime.store.node(2) != nil && runtime.loads == 1 }
    }

    @Test func dispatchesLifecycleEventsWithoutWaitingForJavaScript() async throws {
        let runtime = try runtime(
            busy + mountScript + """
                globalThis.__svelteDispatch = (id, type) => { busy(100); attr(id, type, true); };
                """)
        let node = try #require(runtime.store.node(2))
        let waited = waits(on: runtime) {
            runtime.dispatch(2, "appear")
            runtime.dispatch(2, "disappear")
        }
        #expect(waited == 0)
        try await eventually { node.attributes["appear"] == .bool(true) && node.attributes["disappear"] == .bool(true) }
    }

    @Test func sendsEventsFromTheFirstTreeBeforeTheBundleFinishesEvaluating() async throws {
        let gate = Gate()
        defer { gate.close() }
        try (Gate.script + mountScript + "globalThis.__svelteDispatch = (id, type) => attr(id, type, true);\ngate();\n")
            .write(to: gate.url, atomically: true, encoding: .utf8)
        let runtime = SvelteRuntime(source: .bundle(gate.url))
        runtime.start()
        try await eventually {
            runtime.drain()
            return runtime.store.node(2) != nil
        }
        #expect(runtime.loads == 0)
        runtime.dispatch(2, "appear")
        gate.open()
        try await eventually { runtime.store.node(2)?.attributes["appear"] == .bool(true) && runtime.loads == 1 }
    }

    @Test func runsFinalizersOnTheJavaScriptThread() async throws {
        let runtime = try runtime(
            mountScript + """
                let finalized = 0;
                const registry = new FinalizationRegistry(() => { finalized++; });
                const fill = () => { for (let index = 0; index < 2000; index++) registry.register({ index }, index); };
                fill();
                globalThis.__svelteDispatch = () => { fill(); __nativeGC(); attr(2, "finalized", finalized > 0); };
                """)
        let node = try #require(runtime.store.node(2))
        for _ in 0..<40 where node.attributes["finalized"] != .bool(true) {
            runtime.dispatch(2, "tick")
            try await eventually { node.attributes["finalized"] != nil }
            try await Task.sleep(for: .milliseconds(20))
        }
        #expect(node.attributes["finalized"] == .bool(true))
    }

    @Test func runsQueuedEventsBeforeAnEventThatWaits() throws {
        let runtime = try runtime(
            mountScript + """
                const seen = [];
                globalThis.__svelteDispatch = (id, type) => { seen.push(type); attr(id, "seen", seen.join(" ")); };
                """)
        let node = try #require(runtime.store.node(2))
        runtime.dispatch(2, "appear")
        runtime.dispatch(2, "tap")
        runtime.edit(node, "value", to: .string("typed"), event: "input")
        #expect(node.attributes["seen"] == .string("appear tap input"))
    }

    @Test func keepsTheOldTreeAndIgnoresItsEventsWhileReloading() async throws {
        let gate = Gate()
        defer { gate.close() }
        try (Gate.script + mountScript + "gate();\nglobalThis.__svelteDispatch = (id, type) => attr(id, type, true);\n")
            .write(to: gate.url, atomically: true, encoding: .utf8)
        gate.open()
        let runtime = SvelteRuntime(source: .bundle(gate.url))
        runtime.start()
        try await eventually {
            runtime.settle()
            return runtime.loads == 1
        }
        let root = try #require(runtime.store.node(2))
        gate.close()
        runtime.reload()
        #expect(runtime.store.node(2) === root)
        runtime.dispatch(2, "tap")
        gate.open()
        try await eventually { runtime.loads == 2 }
        let reloaded = try #require(runtime.store.node(2))
        #expect(reloaded !== root)
        runtime.settle()
        #expect(reloaded.attributes["tap"] == nil)
    }
}

struct MainThreadBenchmarks {
    @Test func recordsMainThreadTimeToStartTheFixtureApp() async throws {
        let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        var id = 0
        var waited = 0
        let blocked = milliseconds { waited = waits(on: runtime) { id = runtime.mount("Table", props: "{}", actions: [:]) } }
        try await eventually { runtime.store.root(for: id) != nil }
        print("main thread blocked \(String(format: "%.1f", blocked))ms starting the fixture app")
        #expect(waited == 0)
    }

    @Test func recordsMainThreadTimeForAThousandAppearEvents() throws {
        let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        let id = runtime.mount("Table", props: "{}", actions: [:])
        runtime.settle()
        let root = try #require(runtime.store.root(for: id))
        var waited = 0
        let blocked = milliseconds {
            waited = waits(on: runtime) {
                for _ in 0..<1000 { runtime.dispatch(root.id, "appear") }
            }
        }
        runtime.settle()
        print("main thread blocked \(String(format: "%.1f", blocked))ms dispatching 1,000 appear events")
        #expect(waited == 0)
    }

    @Test func recordsMainThreadTimeForAThousandEditsThatWait() throws {
        let runtime = try runtime(mountScript)
        let node = try #require(runtime.store.node(2))
        var waited = 0
        let blocked = milliseconds {
            waited = waits(on: runtime) {
                for index in 0..<1000 { runtime.edit(node, "value", to: .number(Double(index)), event: "input") }
            }
        }
        print("main thread blocked \(String(format: "%.1f", blocked))ms for 1,000 edits that wait")
        #expect(waited == 1000)
        #expect(node.attributes["input"] == .number(999))
    }
}
