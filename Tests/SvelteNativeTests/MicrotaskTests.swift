import Foundation
import JavaScriptCore
import Testing

@testable import SvelteNative

struct MicrotaskTests {
    private let probe = """
        globalThis.order = [];
        globalThis.schedule = (name) => {
          order.push(name);
          Promise.resolve().then(() => order.push(`${name} then`));
          (async () => {
            await null;
            order.push(`${name} await`);
          })();
        };
        """

    @Test func runsMicrotasksBeforeASwiftCallReturns() throws {
        let runtime = try runtime(mountScript + probe)
        let order = runtime.evaluate { context in
            _ = context.objectForKeyedSubscript("schedule")?.call(withArguments: ["call"])
            return context.evaluateScript("order.join(', ')")?.toString()
        }
        #expect(order == "call, call then, call await")
    }

    @Test func runsMicrotasksBetweenTimersAndDispatches() async throws {
        let runtime = try runtime(
            mountScript + probe
                + """
                globalThis.__svelteDispatch = (id, type) => schedule(type);
                setTimeout(() => schedule("first timer"), 0);
                setTimeout(() => {
                  schedule("second timer");
                  attr(2, "order", order.join(", "));
                }, 0);
                """)
        try await eventually { runtime.store.node(2)?.attributes["order"] != nil }
        #expect(
            runtime.store.node(2)?.attributes["order"]
                == .string(
                    "first timer, first timer then, first timer await, second timer"))
        runtime.evaluate { _ = $0.evaluateScript("order = []") }
        runtime.dispatch(2, "tap")
        runtime.dispatch(2, "press")
        runtime.settle()
        let order = runtime.evaluate { $0.evaluateScript("order.join(', ')")?.toString() }
        #expect(order == "tap, tap then, tap await, press, press then, press await")
    }
}
