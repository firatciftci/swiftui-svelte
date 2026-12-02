# Performance

## Keeping your app fast

- **Key every `{#each}`.** With a key, Svelte moves rows when the order changes instead of building them again.
- **Put long collections in a `list`, or in a lazy stack or grid inside a `scrollview`.** SwiftUI then creates rows only as they scroll into view. That works when every direct child of the container is a single row. If one of them is a `group` or a `disclosuregroup`, SwiftUI has to build every row up front to count them, so keep those out of long lists. A `sectionview` is fine as a direct child, because its rows are counted the same way.
- **Change state in place.** Setting `todo.done = true` updates one toggle, and Svelte sends only that change to Swift. Replacing the whole array makes Svelte compare every row.
- **Load big lists in pages.** Creating 1,000 rows at once takes a few frames. [Loading data](loading-data.md) shows how to load the next page as the user scrolls.
- **Debounce text fields that start work.** `debounce` on a `textfield` waits until the user stops typing before `oninput` runs.
- **Write the attributes an element will need in its markup.** Each element only pays for the modifier groups it uses, such as framing, typography, or accessibility, and a group stays on once an element uses it. Turning a group on after the element appears rebuilds the element's content once, which resets state inside it, like a text field's focus or a child's `$state`. The `svelteNative()` Vite plugin declares each modifier attribute that the markup sets from an expression, and each class named in a dynamic `class` value or a `class:` directive, so `opacity={faded ? 0.5 : undefined}` and `class={selected ? "bg-blue-500" : ""}` start with their groups on. Classes that only apply in some conditions, such as `dark:` or `md:`, count from the start too. Inside a group that's on, changing a value doesn't rebuild anything, with these exceptions:
  - `a11ychildren`, `aspectratio`, `cellanchor`, `columnalignment`, `compositinggroup`, `contentshape`, `hidden`, `lighten`, `linebox`, `position`, and `tag` rebuild the content each time they switch between having a value and not having one, and `hidden` also rebuilds it each time it switches between true and false. The `a11yactivate`, `a11yadjust`, and `a11yescape` events also rebuild the content when a handler comes or goes.
  - Setting `color`, `tint`, `weight`, `design`, or `italic` for the first time rebuilds the content once. So does setting a minimum, ideal, or maximum size for the first time (including a `width` or `height` of `"infinity"`). Giving an element its first `auto` margin does too. SwiftUI has no way to apply these modifiers without changing the view, so they only start once there's a value, and the element keeps them after that. When a `color`, `tint`, `weight`, `design`, or `italic` value is cleared, the element takes the value from its Svelte ancestors, but not from SwiftUI views outside the `SvelteView`. An element whose sizes are cleared can lay out slightly differently inside a `grid`.
  - Attributes added later through a spread, classes held in variables, a `background` or `overlay` child that appears later, and the first `measure()` call on a ref turn a group on late. Children work the same way: among an element's children, the first `popover` or `confirmationdialog` to appear after the element was created rebuilds its other children once. The element keeps that shape, so later ones rebuild nothing. Other children, such as a `group` or a `sectionview`, never rebuild their siblings.
- **Share one runtime between views of the same bundle.** Each `SvelteRuntime` loads and runs the whole bundle, which took the example app about 90 ms and 20 MB in a simulator. Another view on a runtime that's already running only pays for its own nodes. [Embedding in a Swift app](embedding.md) shows how.
- **Measure a Release build on a device.** The simulator runs JavaScriptCore with its JIT compiler, and devices run it without one, so the simulator can be several times faster. The next section shows how to measure.

## Measurements

On an iPhone 17 Pro, with a Release build, over two runs of the benchmark on a list of 1,000 rows:

| Scenario           | Svelte          | Swift   | Longest frame |
| ------------------ | --------------- | ------- | ------------- |
| Create 1,000 rows  | 79ms            | 28–31ms | 129–140ms     |
| Update all labels  | 24–33ms         | 3ms     | 33–36ms       |
| Update one label   | 1ms             | 0.1ms   | 17ms          |
| Reverse            | 122ms           | 1ms     | 139–142ms     |
| Clear              | 9–15ms          | 3–17ms  | 38–52ms       |
| Keystroke (median) | 0.6–0.9ms total |         | 52ms          |

"Svelte" is the time Svelte spent updating its tree, "Swift" is the time Swift spent decoding and applying the ops, and "Longest frame" includes SwiftUI's own rendering. Updates to a few nodes, like a keystroke or a single label, fit within a frame. Creating or reversing 1,000 rows at once blocks a few frames, mostly in Svelte's part.

Most of the reverse time comes from a bug in Svelte 5.59. Reversing a keyed `{#each}` takes time proportional to the square of its length ([sveltejs/svelte#19439](https://github.com/sveltejs/svelte/issues/19439)). On the same iPhone with the fix in [#19440](https://github.com/sveltejs/svelte/pull/19440), reversing 1,000 rows took about 21ms in Svelte's part, and the longest frame was about 70ms.

The bridge sends only what's on screen, in the compact encoding described in [Host protocol](protocol.md). In an iPhone 18 Pro simulator with the JIT off and a Debug build, the Swift side takes 4ms to create 1,000 rows (1,004 ops and a 67 KB payload) and takes under 1ms to clear them.

JavaScript runs off the main thread. In the same simulator with a Release build, the longest frame while creating 1,000 rows is 52–85ms, and while reversing them it is 46–94ms. Swift spends about 1ms on the main thread applying the ops; the rest of those frames is SwiftUI laying out the list.

The bundle now loads off the main thread too, and events such as taps, `appear`, and scrolling no longer wait for JavaScript when nothing waits for them. JavaScript runs on a thread of its own, with a run loop, so JavaScriptCore's garbage collector and `FinalizationRegistry` callbacks run there as well instead of on the main thread. On a MacBook, starting the fixture app that the test suite uses held the main thread for 9.6ms before and 0.3–0.9ms after, and sending 1,000 `appear` events held it for 2.2ms before and 0.2ms after. An event that does wait, such as a keystroke, now hands off to the JavaScript thread and back: 1,000 of them held the main thread for 17ms before and 24ms after, about 7 microseconds more for each one. `Tests/SvelteNativeTests/MainThreadTests.swift` records these numbers.

Released nodes are cleaned up on both sides: after 6,000 rows were created and cleared, 13 nodes were still alive in JavaScript, and Swift held only the 7 nodes on screen.

Lazy containers keep memory flat while scrolling. In an iPhone 18 Pro simulator with a Debug build, a `list` of 10,000 rows took 240 MB when it opened and 170 MB after scrolling through 3,000 rows. A lazy stack of the same rows went from 140 MB to 156 MB. Before version 1.0, SwiftUI built every row of a `list` when it opened, which took 980 MB, and a lazy stack kept 160 MB of rows it had scrolled past. To measure it yourself, open the Playground tab of the example app, open one of the 10,000-row screens in the Navigation section, and tap **Scroll through 3,000 rows**. The label next to the button shows the memory when the screen opened, before scrolling, and after.

### Live reload

In an iPhone 18 Pro simulator on iOS 27.2, on a Mac with an Apple M5 Pro, an edit to a route page in the template's app showed up a median of 132ms after the file was saved, and between 33ms and 145ms over 20 saves. The time runs from the save until the edited component's `$effect` runs in the app, just before SwiftUI draws the next frame. It covers Vite noticing the change, compiling the component, sending the update, and swapping the component in the app.

### Startup

A runtime starts the first time a `SvelteView` that uses it appears. It then reads the bundle, creates a JavaScript context, runs the bundle, mounts the component, and hands the first batch of nodes to SwiftUI. All of that happens after iOS has finished setting up the app's first scene. To overlap the JavaScript work with that setup, create the runtime when the app starts and call `start()`:

```swift
@main
struct MyApp: App {
    private let runtime: SvelteRuntime

    init() {
        runtime = SvelteRuntime(source: .bundle(Bundle.main.bundleURL.appending(path: "app.js")))
        runtime.start()
    }

    var body: some Scene {
        WindowGroup { SvelteView(runtime: runtime) }
    }
}
```

`start()` loads and runs the bundle on the JavaScript thread right away, so by the time the view appears, only the mount is left. When the build wrote a snapshot that fits, `start()` reads the snapshot instead, as [The first frame](#the-first-frame) describes; calling it again does nothing.

The example app does this. In an iPhone 18 Pro simulator with a Release build and the JIT off, over five cold launches each, the time from launch until the first screen appeared went from a median of 544ms (513–577ms) with `SvelteView(source:)` to 508ms (502–575ms) with `start()` in the app's `init`. With the JIT on, it went from 534ms to 508ms. A typical launch with the JIT off spent its time this way:

| Step                                          | Time      | Thread     |
| --------------------------------------------- | --------- | ---------- |
| iOS loads the app and sets up its first scene | 400–470ms | Main       |
| Create the JavaScript context                 | 8–9ms     | JavaScript |
| Run the 580 KB bundle                         | 24–28ms   | JavaScript |
| Mount the Playground screen                   | 20–22ms   | JavaScript |
| Apply the first batch of 1,187 nodes          | 9–14ms    | Main       |
| SwiftUI builds the screen                     | 43–47ms   | Main       |

The first row was measured under Instruments, which slows it down. With `start()` in `init`, the context and the bundle are ready before the first scene is, so only the last three rows remain after the view appears.

To see these steps in your own app, record it with the Points of Interest instrument in Instruments. Svelte Native marks each step under the `dev.sveltenative` subsystem: `Load bundle`, `Evaluate bundle`, `Call` (each call into JavaScript, such as `__svelteMount` or an event, with the function's name), `Apply batch`, and a `Show component` event when a mounted component first appears.

### The first frame

`vite build` prerenders the app's first screen, and the `svelteNative()` plugin writes it next to the bundle as a snapshot named after `outFile` with the extension `.snapshot`. Keep it in the same folder as the bundle, the way the template does. When the app starts from a bundle file, Svelte Native draws the snapshot before it loads the bundle, so the app runs no JavaScript before its first frame, and it loads the bundle once that frame has been drawn. Taps and typing that arrive before then reach the app once it has, and the bundle takes over the views on screen without building them again.

The app skips the snapshot and starts as it would without one when:

- The source is a dev server or a remote bundle, the runtime is starting again, or more than one view uses the runtime.
- The bundle isn't the one that the snapshot came from.
- A storage key that the first screen reads holds a value that the build didn't see, which happens once the user changes the data that the screen shows.
- No variant fits the device's settings, for example when the device uses a language that isn't in `locales`.

The build writes no snapshot, and prints a warning that names the reason, when the first screen depends on something it can't know ahead of time: the clock, `Math.random()`, the window size, the safe area, the pixel ratio, the time zone, or the preferred languages. Read those after the first frame, for example in an `$effect`, or show them on a later screen. It also writes no snapshot, and warns with the error, when the first screen throws while the build prerenders it or when the bundle doesn't mount the component that `component` names. When the screen changes with the color scheme, the localization, the Dynamic Type size, the size classes, the idiom, or an accessibility setting, the build writes a variant for each value, up to 32 variants.

Pass `snapshot: false` to the plugin to turn snapshots off, or pass an object to set what the build prerenders: `locales` lists the app's localizations, with the default first, and `component` and `props` name the mount, which are `"default"` and `{}` unless you set them.

In the example app, on an iPhone 18 Pro simulator with a Release build, the process retired a median of 29.3e9 instructions before its first frame with the snapshot, 31.2e9 without it, and 26.5e9 for a SwiftUI version of the same screen, over ten cold launches each. [The decision note](decisions/zero-javascript-first-frame.md) has the details.

### One runtime or several

Each `SvelteRuntime` has its own JavaScript context, and it loads and runs the whole bundle before it mounts anything. Views that share a runtime pay that cost once. In an iPhone 18 Pro simulator with a Debug build, the example app's 580 KB bundle and its Playground screen of 1,187 nodes gave these medians over five runs. The time runs until Swift holds the mounted nodes, before SwiftUI draws them:

| Scenario                                 | Time | Memory |
| ---------------------------------------- | ---- | ------ |
| Another runtime, mounting the screen     | 88ms | 20 MB  |
| Another runtime, loading the bundle only | 69ms | 13 MB  |
| Another view on a shared runtime         | 7ms  | 3 MB   |

The first runtime in a process costs more, about 110–140ms and 36 MB, because JavaScriptCore sets itself up then. Most of the cost of another runtime is loading the bundle, so it grows with the bundle's size, while another view on a shared runtime costs only what its own nodes cost. To measure it yourself, run `nr build`, then run `EngineCostTests` in `Tests/SvelteNativeTests`, which prints these numbers. These are simulator numbers, and a device runs JavaScriptCore without its JIT compiler, so the times there can be higher.

### Compared with plain SwiftUI

The example app includes the same benchmark written in plain SwiftUI, with `@Observable` rows in a `List` and the same page of 300 entries in a `ScrollView`. In an iPhone 18 Pro simulator, with a Release build and the JIT off, the longest frames over four runs that alternated between the two were:

| Scenario                                       | Svelte Native | Plain SwiftUI |
| ---------------------------------------------- | ------------- | ------------- |
| Create 1,000 list rows                         | 66–79ms       | 56–69ms       |
| Update all, update one, toggle all, append one | 17ms          | 17ms          |
| Reverse 1,000 list rows                        | 44–49ms       | 39–58ms       |
| Clear 1,000 list rows                          | 17ms          | 17ms          |
| Create a page of 300 entries                   | 141–146ms     | 101–106ms     |
| Update every entry on the page                 | 17–48ms       | 17–49ms       |
| Clear the page                                 | 33–49ms       | 17–39ms       |

Before version 1.0, every element went through the whole chain of about 20 modifier groups, so creating the page took 518ms and clearing it took 230ms. Now each element is a single type-erased view that applies only the modifier groups it uses, and SwiftUI creates nothing for the groups it skips. A `txt` with plain text is a plain `Text`.

Reversing a keyed `{#each}` used to cost Svelte 109ms for 1,000 rows, because Svelte 5.59's keyed reconciliation is quadratic for reversals ([sveltejs/svelte#19439](https://github.com/sveltejs/svelte/issues/19439)). Until the fix ([#19440](https://github.com/sveltejs/svelte/pull/19440)) ships in Svelte, the `svelteNative()` Vite plugin applies it to Svelte's `each` block when it builds your bundle, which brings the reversal down to 13ms. The plugin leaves the file alone if its source doesn't match, for example once a Svelte release includes the fix.

<details>
<summary>Running the benchmark</summary>

`pnpm bench` builds [`Bench.svelte`](../example/src/Bench.svelte) instead of the example app. It runs a fixed set of scenarios on a 1,000-row `list` (create, update all, update one, toggle all, reverse, append one, simulated typing, clear, and a loop that creates and clears rows and checks that nodes get released) and logs one `BENCH` line per scenario with `console.log`. The host writes `console.log` output to the unified log under the `dev.sveltenative` subsystem, not to standard output, so read the lines from there. Run `pnpm build` afterward to get the example app back. Benchmark a Release build, because Debug builds of the Swift side are several times slower.

To sign for a device, create `example/ios/Local.xcconfig`, which git ignores, with your team ID and a bundle ID that's free on your account:

```xcconfig
DEVELOPMENT_TEAM = YOUR_TEAM_ID
PRODUCT_BUNDLE_IDENTIFIER[sdk=iphoneos*] = com.yourname.SvelteHost
```

Then build, install, and launch. `xcrun devicectl list devices` shows the device ID. To read the `BENCH` lines, open Console.app, select the device, and search for `BENCH`.

```sh
pnpm bench
pnpm ios:project
xcodebuild -project example/ios/SvelteHost.xcodeproj -scheme SvelteHost -configuration Release \
  -destination 'id=DEVICE_ID' -derivedDataPath example/ios/build -allowProvisioningUpdates build
xcrun devicectl device install app --device DEVICE_ID example/ios/build/Build/Products/Release-iphoneos/SvelteHost.app
xcrun devicectl device process launch --terminate-existing --device DEVICE_ID com.yourname.SvelteHost
```

Apps on iOS devices run JavaScriptCore without its JIT compiler, but the simulator has it. To get closer to device numbers in the simulator, start streaming the log in one terminal, then launch with the JIT turned off in another:

```sh
xcrun simctl spawn booted log stream --style compact --predicate 'subsystem == "dev.sveltenative"' | grep BENCH
SIMCTL_CHILD_JSC_useJIT=false xcrun simctl launch --terminate-running-process booted com.example.SvelteHost
```

With the JIT off, an iPhone 18 Pro simulator came within about 1.5 times the device numbers: Svelte took 64ms to create 1,000 rows and 82ms to reverse them, and Swift's times were about the same as on the device.

To run the plain SwiftUI version, launch the Release build with the `-NativeBench` argument. It prints one `NATIVE` line per scenario to standard output, in the same format as the `BENCH` lines, so `--console-pty` on `simctl launch` or `--console` on `devicectl device process launch` shows them.

</details>
