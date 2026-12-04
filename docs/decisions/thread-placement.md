# Thread placement

Status: accepted, December 2026.

## Decision

The `svelteNative()` Vite plugin decides at compile time which code runs on the main thread. A component imports `drag()`, `scroll()`, or `time` from `@sveltenative/swiftui/signals`, and the plugin compiles each attribute expression and each `$derived` that reads one of them into a small JSON expression, which the host evaluates on the main thread on every frame of the gesture. Everything else stays in JavaScript, and when a signal is read somewhere the plugin can't compile, such as text or an `{#if}`, the signal sends its values to JavaScript on every frame and the plugin warns with the file, the line, and the reason.

The compiler pass lives in `src/placement.ts`, the expression format and its JavaScript evaluator in `src/signals-ir.ts`, and the Swift evaluator in `Sources/SvelteNative/SignalExpression.swift`, `SignalBinding.swift`, and `Signals.swift` (section 3.11 of [Host protocol](../../contributing/protocol.md) specifies the format).

## Candidates

- **Compile-time placement** is the decision; the developer writes ordinary Svelte, and the compiler finds the expressions that can run natively. A host on another platform implements one small evaluator, whose results `conformance/signals.json` pins.
- **Worklets**, as in React Native Reanimated, are functions marked to run on the UI thread in a second JavaScript runtime. They can run any JavaScript, but they need a second JavaScriptCore virtual machine on the main thread, which has its own startup time, memory, and garbage collection pauses, and they need a way to copy closures between the two runtimes and rules about what a worklet may capture.
- **Declarative animation values**, as in React Native's `Animated` with the native driver, are a graph of nodes such as `add`, `multiply`, and `interpolate` that the app builds by hand. The graph is close to the IR here, but the developer writes the graph instead of an expression, and the same logic can't be shared with code that runs in JavaScript.
- **Faster bridging only**: keep every frame in JavaScript and make each trip cheaper; the main thread already doesn't wait for JavaScript, which runs on its own thread, but a busy JavaScript thread still delays every frame of the gesture, and on a device JavaScriptCore runs without its JIT.

Compile-time placement keeps the developer in Svelte, needs no second engine, and uses a format small enough to implement again on Android and the web, but in exchange only the supported operations run natively, and anything else stays in JavaScript with a warning.

## Bridge traffic

`SignalTests` in `Tests/SvelteNativeTests` drives a real runtime through 121 frames of a drag and counts the calls into JavaScript and the batches JavaScript commits back, before and after:

| Card                       | Calls into JavaScript | Batches back |
| -------------------------- | --------------------- | ------------ |
| `drag()` with bound values | 0                     | 0            |
| `ondrag` handler and state | at least 121          | at least 120 |

With native signals, a drag reaches JavaScript once, when it ends and the component has an `onend`.

## Hitches

The Catalog tab's `signals` page has a card that rotates and fades as it's dragged, and a header that shrinks as the page scrolls, and the app has two versions of that page, one with native signals and one with event handlers. `SignalsTwin.swift` in the example app is the same screen in plain SwiftUI, inside the same tab view and navigation stack. Each UI test in `SignalsUITests` launches one of the three, then drags the card three times and scrolls the page down and up, five times over. A display link in the app counts frames and hitches while a finger is down and for 0.4 seconds after it lifts, where a hitch is a frame that arrives more than 1.5 frame intervals after the one before it.

In an iPhone 17 Pro simulator on iOS 27.2, with a Release build, over three runs:

| Screen         | Frames      | Hitches | Time hitching |
| -------------- | ----------- | ------- | ------------- |
| Plain SwiftUI  | 1,145–1,187 | 35–57   | 774–1,478 ms  |
| Native signals | 1,194–1,201 | 33–48   | 701–885 ms    |
| Event handlers | 1,204–1,210 | 36–41   | 708–790 ms    |

Most hitches in all three come from the test itself: XCUITest reads the app's accessibility tree before each gesture, and in a Time Profiler recording, resolving the tab view's localized labels for it took most of the main thread's time. Native signals had no more hitches than plain SwiftUI in any run, and event handlers don't hitch more in the simulator either, because JavaScript runs off the main thread with its JIT on. Their cost is the bridge traffic above, and lag when the JavaScript thread is busy, which these tests don't measure. Since `XCTHitchMetric` reports nothing in the simulator, the app counts hitches itself.

## Reproducing

- `JSC_useJIT=0 xcrun swift test --filter SignalTests` runs the conformance fixture and the bridge counts.
- `pnpm run build`, then run `SignalsUITests` with `TEST_RUNNER_SVELTENATIVE_HITCHES=1` and a Release build; each test prints a `HITCHES` line and attaches it to the result.
