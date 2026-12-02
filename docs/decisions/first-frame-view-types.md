# First-frame view types

Status: accepted in #202. #84 stays open, because the first frame still costs more than the SwiftUI version.

## Decision

Each element builds its view one step at a time from the modifiers that its node uses, and erases the result with `AnyView`, rather than declaring a fixed chain of modifiers that each check their own attribute. Before this change, a text field applied the keyboard, content type, and autocapitalization modifiers whether or not the node set them, and every node went through the accessibility, focus, and section modifiers. SwiftUI instantiates every type in a fixed chain, including both branches of an `if` and every modifier that ends up doing nothing, so the cost grew with what an element could do rather than with what it did.

A modifier whose attribute can appear after the first render stays in place once it appears, so that adding the attribute doesn't give the view a new identity and reset its state. The node records this in its `ModifierSet`, with one bit for each group of attributes, such as the input traits of a text field, the header and footer of a section, a focus ID, or the accessibility actions, and the element applies the group's modifiers from then on, even after the attribute is removed.

The host also observes the window through one `UIView` instead of three, which reports the system color scheme, the hinge of a foldable device, and the window that the screen is in. It starts the network monitor and the hardware keyboard observer when it loads the bundle, not when it starts the runtime, so neither runs before the first frame.

## Why the type count matters

Most of the difference from the SwiftUI version before the first frame comes from work that grows with the number of distinct view types SwiftUI renders, not from the bodies of Svelte Native's views, which cost about 7e6 instructions in all. For each new type, SwiftUI looks up its protocol conformances, and the first lookup searches the conformance records of every loaded image, and AttributeGraph lays out the type's fields, mostly on a background thread. Before this change, SwiftUI laid out 1,544 distinct types before the first frame of the example app, against 1,049 for the SwiftUI version.

## Measurements

The example app ran on an iPhone 18 Pro simulator clone, headless and from a Release build, as in [the zero-JavaScript first frame](zero-javascript-first-frame.md). Builds from before and after this change were installed in turn on the same simulator, and each of 28 rounds launched the snapshot mode and the SwiftUI version of both builds. The counts are the instructions the process retired before its first frame, by the in-app count, shown as medians with the range in parentheses, and the difference and the ratio are medians over the rounds:

| Build  | Snapshot                  | SwiftUI version           | Difference | Ratio |
| ------ | ------------------------- | ------------------------- | ---------- | ----- |
| Before | 29.08e9 (25.54e9–29.87e9) | 26.40e9 (24.69e9–26.72e9) | 2.69e9     | 1.102 |
| After  | 27.65e9 (24.82e9–28.20e9) | 26.65e9 (24.91e9–27.00e9) | 0.97e9     | 1.036 |

The SwiftUI version changed too, because it had left out parts of the screen that the Svelte version renders: tab customization, the layout direction of the preferred localization, a navigation stack with a path, the focus state of the text field, the search state, the context menu's preview, and the empty search state. Rendering them costs it about 0.2e9 instructions, and against the old SwiftUI version the snapshot mode is now 1.18e9 instructions behind, a ratio of 1.045.

With this change, the snapshot mode retires 1.41e9 fewer instructions before its first frame, which is 4.8% of the launch. In 16 launches of an instrumented build with per-thread counters, 0.38e9 of the remaining difference ran on the main thread and 0.51e9 on other threads, almost all of it AttributeGraph laying out types.

The counted benchmark from #14 ran the same two builds four times each, in turn, and the medians, in millions of instructions, show that the updates didn't get slower; changes within 2% fall inside the spread between runs:

| Scenario    | Cold, before | Cold, after | Warm, before | Warm, after |
| ----------- | -----------: | ----------: | -----------: | ----------: |
| idle        |         10.1 |         7.2 |              |             |
| create      |       1329.8 |      1340.1 |        745.6 |       741.5 |
| update-all  |        174.8 |       156.7 |         95.4 |        94.2 |
| update-one  |          8.9 |         8.7 |          6.4 |         6.5 |
| toggle-all  |        393.6 |       352.4 |         99.9 |        92.5 |
| reverse     |        568.8 |       570.7 |        538.5 |       531.1 |
| append-one  |        246.2 |       243.0 |        234.0 |       231.6 |
| clear       |        219.6 |       223.1 |        182.4 |       184.9 |
| page-create |       2410.2 |      1977.5 |       2357.3 |      1952.8 |
| page-update |        311.2 |       301.6 |        292.6 |       276.0 |
| page-clear  |        415.6 |       360.1 |        474.4 |       383.6 |

Six seconds after launch, the snapshot mode's memory footprint was 62 MB (62–68 MB) after the change and 64 MB (64–65 MB) before it, in three launches each, against 29 MB for the SwiftUI version, which loads no JavaScript engine.

## What's left

The remaining 0.97e9 instructions come from types that the Svelte version still renders and the SwiftUI version doesn't: the root view's observers and geometry readers, the customization modifiers of the tab sections, the chains of row modifiers, and the views that connect a text field to its node. Removing them would mean giving up behavior that every app gets, such as reporting the safe area and the keyboard height to JavaScript, or adding that behavior after the first frame, which would make the first frame differ from the settled screen.

`pnpm run bench:first-frame` launches the snapshot mode and the SwiftUI version of a Release build in turn on a booted simulator, and it fails when the median ratio of their counts is above the budget in `scripts/first-frame-budget.json`, which is 1.05. It doesn't run in CI, because the macOS runners are virtual machines that may not expose instruction counters, a question that #21 is checking for the counted benchmark.
