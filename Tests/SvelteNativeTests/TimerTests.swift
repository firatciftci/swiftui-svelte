import Foundation
import JavaScriptCore
import Testing

@testable import SvelteNative

struct TimerTests {
    @Test func runsTimers() async throws {
        let runtime = try runtime(
            mountScript + """
                let ticks = 0;
                const interval = setInterval(() => {
                  ticks++;
                  if (ticks === 3) {
                    clearInterval(interval);
                    attr(2, "ticks", ticks);
                  }
                }, 5);
                const canceled = setTimeout(() => {
                  attr(2, "canceled", true);
                }, 5);
                clearTimeout(canceled);
                """)
        try await eventually { runtime.store.node(2)?.attributes["ticks"] == .number(3) }
        try await Task.sleep(for: .milliseconds(50))
        #expect(runtime.store.node(2)?.attributes["ticks"] == .number(3))
        #expect(runtime.store.node(2)?.attributes["canceled"] == nil)
    }

    @Test func clampsNestedZeroDelayTimersToFourMillisecondsAfterFiveLevels() async throws {
        let runtime = try runtime(
            mountScript + """
                let level = 0;
                let started = 0;
                const step = () => {
                  level++;
                  if (level === 6) started = Date.now();
                  if (level === 30) attr(2, "elapsed", Date.now() - started);
                  else setTimeout(step, 0);
                };
                setTimeout(step, 0);
                """)
        try await eventually { runtime.store.node(2)?.attributes["elapsed"] != nil }
        let elapsed = try #require(runtime.store.node(2)?.attributes["elapsed"]?.number)
        #expect(elapsed >= 24 * 4 * 0.8, "24 nested timers took \(elapsed) ms")
    }

    @Test func clampsDelaysLikeBrowsers() async throws {
        let runtime = try runtime(
            mountScript + """
                let fired = 0;
                for (const delay of [NaN, undefined, "soon", "10", -5, Infinity, 2 ** 32]) {
                  setTimeout(() => attr(2, "fired", ++fired), delay);
                }
                setTimeout(() => attr(2, "far", true), 2 ** 31);
                setTimeout((a, b) => attr(2, "sum", a + b), 0, 2, 3);
                try {
                  setTimeout("attr(2, 'evaluated', true)", 0);
                } catch (error) {
                  attr(2, "refused", error instanceof TypeError);
                }
                const order = [];
                const interval = setInterval(() => {
                  order.push("interval");
                  clearInterval(interval);
                }, 0);
                setTimeout(() => {
                  order.push("timeout");
                  attr(2, "order", order.join(" "));
                }, 0);
                """)
        try await eventually { runtime.store.node(2)?.attributes["fired"] == .number(7) }
        #expect(runtime.store.node(2)?.attributes["sum"] == .number(5))
        #expect(runtime.store.node(2)?.attributes["order"] == .string("interval timeout"))
        #expect(runtime.store.node(2)?.attributes["far"] == .bool(true))
        #expect(runtime.store.node(2)?.attributes["refused"] == .bool(true))
        #expect(runtime.store.node(2)?.attributes["evaluated"] == nil)
    }

    @Test func releasesTheTimersOfTimeoutSignalsThatNothingListensTo() async throws {
        let runtime = try webRuntime()
        let before = runtime.engine.sync { $0.timers.count }
        runtime.evaluate { context in
            _ = context.evaluateScript("for (let i = 0; i < 10000; i++) AbortSignal.timeout(60000);")
        }
        let released = ContinuousClock.now + .seconds(30)
        while runtime.engine.sync({ $0.timers.count }) - before >= 100, ContinuousClock.now < released {
            runtime.evaluate { context in JSGarbageCollect(context.jsGlobalContextRef) }
            try await Task.sleep(for: .milliseconds(20))
        }
        #expect(runtime.engine.sync { $0.timers.count } - before < 100)
        let heard = runtime.evaluate { context in
            context.evaluateScript(
                """
                globalThis.heard = [];
                AbortSignal.timeout(1).addEventListener("abort", (event) => heard.push(event.target.reason.message));
                AbortSignal.timeout(1).onabort = () => heard.push("onabort");
                """)
            JSGarbageCollect(context.jsGlobalContextRef)
            return true
        }
        #expect(heard == true)
        let deadline = ContinuousClock.now + .seconds(5)
        var messages: Array<String> = []
        while messages.count < 2, ContinuousClock.now < deadline {
            pumpRunLoop()
            runtime.evaluate { context in JSGarbageCollect(context.jsGlobalContextRef) }
            messages = runtime.evaluate { $0.evaluateScript("heard")?.toArray() as? Array<String> }.flatMap(\.self) ?? []
        }
        #expect(Set(messages) == ["The operation timed out.", "onabort"])
    }
}
