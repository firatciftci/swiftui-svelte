import Foundation
import Testing

@testable import SvelteNative

@MainActor
struct ErrorReportingTests {
    final class Reports {
        var messages: Array<String> = []
    }

    private func start(_ reports: Reports) throws -> SvelteRuntime {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url)) { reports.messages.append($0.message) }
        runtime.start()
        runtime.settle()
        return runtime
    }

    private func run(_ script: String, on runtime: SvelteRuntime) {
        _ = runtime.evaluate { _ = $0.evaluateScript(script) }
    }

    private func value(_ name: String, on runtime: SvelteRuntime) -> String? {
        runtime.evaluate { $0.evaluateScript("JSON.stringify(\(name))")?.toString() }.flatMap(\.self)
    }

    private func wait(_ reports: Reports, for count: Int, on runtime: SvelteRuntime) async throws {
        try await eventually {
            runtime.settle()
            return reports.messages.count >= count
        }
        try await Task.sleep(for: .milliseconds(50))
        runtime.settle()
    }

    @Test func dispatchesUncaughtErrorsToGlobalListenersBeforeTheOverlay() async throws {
        let reports = Reports()
        let runtime = try start(reports)
        run(
            """
            globalThis.seen = [];
            addEventListener("error", (event) => {
              seen.push([event instanceof ErrorEvent, event.message, event.error.message]);
              if (event.error.message.startsWith("quiet")) event.preventDefault();
            });
            queueMicrotask(() => { throw new Error("microtask"); });
            setTimeout(() => { throw new Error("quiet timer"); }, 0);
            setTimeout(() => { throw new Error("timer"); }, 0);
            reportError(new Error("reported"));
            const target = new EventTarget();
            target.addEventListener("ping", () => { throw new Error("listener"); });
            target.dispatchEvent(new Event("ping"));
            """, on: runtime)
        try await wait(reports, for: 4, on: runtime)
        #expect(
            value("seen", on: runtime)
                == #"[[true,"Error: reported","reported"],[true,"Error: listener","listener"],"#
                + #"[true,"Error: microtask","microtask"],[true,"Error: quiet timer","quiet timer"],[true,"Error: timer","timer"]]"#
        )
        #expect(reports.messages == ["Error: reported", "Error: listener", "Error: microtask", "Error: timer"])
    }

    @Test func reportsAnErrorThrownByAnErrorListenerWithoutDispatchingItAgain() async throws {
        let reports = Reports()
        let runtime = try start(reports)
        run(
            """
            globalThis.calls = 0;
            addEventListener("error", () => { calls += 1; throw new Error("listener failed"); });
            reportError(new Error("first"));
            """, on: runtime)
        try await wait(reports, for: 2, on: runtime)
        #expect(value("calls", on: runtime) == "1")
        #expect(reports.messages == ["Error: listener failed", "Error: first"])
    }

    @Test func showsARejectionThatNothingHandlesInDebugBuilds() async throws {
        let reports = Reports()
        let runtime = try start(reports)
        run(
            """
            (async () => { throw new Error("mount failed"); })();
            Promise.reject(new Error("handled")).catch(() => {});
            """, on: runtime)
        try await wait(reports, for: 1, on: runtime)
        #expect(reports.messages == ["Error: mount failed"])
    }

    @Test func survivesRejectionReasonsWithHostileGetters() async throws {
        let reports = Reports()
        let runtime = try start(reports)
        run(
            """
            Promise.reject(Object.create(null, {
              stack: { get() { throw new Error("stack getter"); } },
              toString: { get() { throw new Error("toString getter"); } },
            }));
            Promise.reject(new Proxy({}, { get() { throw new Error("proxy getter"); } }));
            Promise.reject({ stack: "x".repeat(1 << 20), toString: () => "huge stack" });
            setTimeout(() => (async () => { throw new Error("after"); })(), 0);
            """, on: runtime)
        try await eventually {
            runtime.settle()
            return reports.messages.contains("Error: after")
        }
        #expect(reports.messages.contains("huge stack"))
        #expect(value("1 + 1", on: runtime) == "2")
    }
}
