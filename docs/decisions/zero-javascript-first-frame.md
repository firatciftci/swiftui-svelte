# Zero-JavaScript first frame

Status: accepted for the prototype in #84, with the production rollout in #147.

## Decision

`vite build` prerenders the first screen of the app into a snapshot file, `app.snapshot`, which sits next to the bundle. On a cold start, the iOS host checks that the snapshot fits the bundle, the stored data, and the device, then draws it before it loads the bundle, and it starts the JavaScript engine only after the frame that shows the snapshot has been drawn. The bundle then mounts the component with the snapshot's node IDs and takes over the native nodes with the `adopt` opcode of protocol 5, which [the host protocol](../../contributing/protocol.md#312-snapshots-and-hydration) describes.

## Snapshot format

The north star calls for a binary snapshot, but this one is JSON: one header line and one line for each variant, each a batch in the format that `__nativeCommit` already carries. Because the host reads it with the batch reader that the conformance fixtures and the fuzz tests already cover, a snapshot can't hold anything that a batch can't.

The decoding cost doesn't justify a second format: in an optimized build on the Mac that ran the simulator, reading and checking the header takes 61 µs, parsing the 2,720-byte variant of the example app takes 31 µs (a binary format could save part of that), and building its nodes takes 90 µs, while the process retires about 2.9e10 instructions before its first frame.

## Output that depends on the environment

A snapshot is only useful if it matches what the app would have drawn, so the prerender runs the bundle in Node's `vm` with a fixed clock, a seeded random source, recorded storage, and native modules that never reply, and it renders the first screen more than once:

- When the first screen reads the clock or the random source, or depends on the viewport, the safe area, the pixel ratio, the time zone, or the preferred languages, the build writes no snapshot and prints a warning that names the cause, because the host can't know these values at build time and a wrong first frame is worse than a late one.
- The build renders the screen once for each value of the axes that a host knows before it draws: color scheme, localization, Dynamic Type size, size classes, idiom, and the accessibility flags. It keeps only the axes that change the tree, and writes one variant for each combination of their values, up to 32, which means a screen that needs more gets no snapshot.
- The header lists each storage key that the first screen read, along with the values that give the same screen, and when the stored data has another value, the host skips the snapshot.

SwiftUI resolves most of these axes itself, such as semantic colors in dark mode and fonts at a larger Dynamic Type size, so they rarely change the tree. The example app's first screen changes only with localization, so its snapshot has two variants, `en` and `ar`, in 5,996 bytes. Rendering every combination instead would mean 384 variants before the accessibility flags, at about 2.7 KB each: 2 color schemes × 2 localizations × 12 Dynamic Type sizes × 2 × 2 size classes × 2 idioms.

Tabs that aren't selected are left out of the snapshot, because SwiftUI doesn't draw them and the example's hidden tabs read the clock.

## Measurements

The example app ran on an iPhone 18 Pro simulator clone, headless and from a Release build, with cold launches that alternated between three modes:

- **Snapshot**: the app as built.
- **No snapshot**: the same bundle without its snapshot, so that the app loads and runs the bundle at launch.
- **SwiftUI**: a SwiftUI version of the same screen in the same app, which loads no JavaScript.

The counts are the instructions that the process retired before its first frame, and the in-app count reads `ri_instructions` from `proc_pid_rusage` at the first display frame that shows the screen, where the app exits; `xctrace` counts them with the CPU Counters template, which records all processes on the host while the simulator launches the app.

Medians, with the range in parentheses:

| Mode        | In-app count, 10 launches each | `xctrace` count, 5 launches each | `xctrace` cycles |
| ----------- | ------------------------------ | -------------------------------- | ---------------- |
| Snapshot    | 29.31e9 (29.10e9–29.60e9)      | 30.34e9 (29.51e9–30.66e9)        | 8.66e9           |
| No snapshot | 31.16e9 (30.81e9–31.39e9)      | 31.42e9 (30.59e9–31.96e9)        | 9.03e9           |
| SwiftUI     | 26.49e9 (26.39e9–26.64e9)      | 26.57e9 (25.78e9–27.14e9)        | 7.32e9           |

The two counts agree within 1% on each launch that both measured. The `xctrace` launches ran while the trace recorded every process on the host, which adds some work to each one.

With the snapshot, the process retires 1.85e9 fewer instructions before its first frame than without it, which is 5.9% of the launch by the in-app count. In three Time Profiler traces with signposts, the bundle started loading 28–36 ms after the first frame. In ten launches with the snapshot, the first frame and a capture of every sixth frame over the next three seconds, through hydration, had the same pixels as the settled screen, so the screen doesn't flash. Without the snapshot, the first frame that shows the navigation bar still differed from the settled screen in about 75% of its pixels in eight of ten launches.

## What's left

The first frame still costs about 10% more than the SwiftUI version, 2.82e9 instructions by the in-app count. Creating and starting the runtime doesn't cost a measurable amount before the first frame; the difference comes from SwiftUI's first render of the views that Svelte Native builds. Before the first frame, the process makes 5,485 distinct Swift protocol conformance lookups, most of them from AttributeGraph, against 3,461 for the SwiftUI version, and the first lookup of each pair searches the conformance records of the loaded images. Erasing the element types with `AnyView` doesn't change the count, and the app pays this cost without the snapshot too. #202 tracks it, and #84 stays open until the first frame is at or below the SwiftUI version.

Other limits of the prototype:

- The host uses a snapshot only for a bundle that it loads from a file, on the first start of the engine, with at most one mount.
- When the user's data differs from the data at build time, the host skips the snapshot, and snapshots written at runtime for the next launch are part of #147.
- The Android host doesn't implement protocol 5 yet (#201).
