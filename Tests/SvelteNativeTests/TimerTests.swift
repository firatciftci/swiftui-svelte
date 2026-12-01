import Foundation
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
}
