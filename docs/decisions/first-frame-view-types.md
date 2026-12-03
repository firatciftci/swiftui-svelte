# First-frame view types

Status: accepted as part of #202. #202 and #84 stay open, because the first frame still costs more than the SwiftUI version.

## Decision

Each element builds its view one step at a time from the modifiers that its node uses, and erases the result with `AnyView`, rather than declaring a fixed chain of modifiers that each check their own attribute. Before this change, a text field applied the keyboard, content type, and autocapitalization modifiers whether or not the node set them, and every node went through the accessibility, focus, and section modifiers. SwiftUI instantiates every type in a fixed chain, including both branches of an `if` and every modifier that ends up doing nothing, so the cost grew with what an element could do rather than with what it did.

A modifier whose attribute can appear after the first render stays in place once it appears, so that adding the attribute doesn't give the view a new identity and reset its state. The node records this in its `ModifierSet`, with one bit for each group of attributes, such as the input traits of a text field, the header and footer of a section, a focus ID, or the accessibility actions, and the element applies the group's modifiers from then on, even after the attribute is removed, and when the compiler declares an attribute as dynamic, the node sets its bit before the first render.

The host also observes the window through one `UIView` instead of three, which reports the system color scheme, the hinge of a foldable device, and the window that the screen is in. It starts the network monitor and the hardware keyboard observer when it loads the bundle, not when it starts the runtime, so neither runs before the first frame.

## Why the type count matters

Most of the difference from the SwiftUI version before the first frame comes from work that grows with the number of distinct view types SwiftUI renders, not from the bodies of Svelte Native's views. For each new type, SwiftUI looks up its protocol conformances, and the first lookup searches the conformance records of every loaded image, and AttributeGraph lays out the type's fields, mostly on a background thread.

## Measurements

The example app ran on an iPhone 18 Pro simulator clone, headless and from a Release build, as in [the zero-JavaScript first frame](zero-javascript-first-frame.md). `pnpm run bench:first-frame` ran 12 rounds on each build, and each round launched the snapshot mode and then the SwiftUI version. The counts are the instructions that the process retired before its first frame, by the in-app count, and the ratio is the median of the rounds' ratios:

| Build  | Snapshot | SwiftUI version | Ratio |
| ------ | -------- | --------------- | ----- |
| Before | 29.28e9  | 27.29e9         | 1.077 |
| After  | 28.47e9  | 27.38e9         | 1.040 |

We also changed the SwiftUI version, because it had left out parts of the screen that the Svelte version renders: tab customization, the layout direction of the preferred localization, a navigation stack with a path, the focus state of the text field, the search state, the context menu's preview, and the empty search state.

The counted benchmark from #14 ran three rounds of each build, and its medians are below, in millions of instructions:

| Scenario    | Cold, before | Cold, after | Warm, before | Warm, after |
| ----------- | -----------: | ----------: | -----------: | ----------: |
| idle        |          6.3 |         6.1 |              |             |
| create      |       2058.9 |      2139.7 |       1842.2 |      1852.5 |
| update-all  |        176.1 |       175.9 |        138.0 |       166.7 |
| update-one  |          7.2 |         6.9 |          7.2 |         6.9 |
| toggle-all  |        505.9 |       473.0 |        215.9 |       209.4 |
| reverse     |        651.2 |       651.7 |        640.0 |       636.8 |
| append-one  |        265.5 |       291.7 |        264.2 |       262.4 |
| clear       |        246.8 |       243.3 |        244.9 |       264.2 |
| page-create |       2568.0 |      2313.7 |       2566.8 |      2269.7 |
| page-update |        343.0 |       323.0 |        338.1 |       319.6 |
| page-clear  |        414.7 |       381.1 |        482.7 |       404.9 |

Append-one has two modes, about 265 and about 292 million instructions, in both builds, and the build with this change lands in the higher one more often on the cold pass. With the checkbox's view built from a `@ViewBuilder` body instead of `AnyView`, append-one cold stayed at 264.1 but toggle-all cold rose to 563.3, so the checkbox keeps `AnyView`.

## What's left

The remaining 1.1e9 instructions come from types that the Svelte version still renders and the SwiftUI version doesn't: the root view's observers and geometry readers, the customization modifiers of the tab sections, the chains of row modifiers, and the views that connect a text field to its node. Removing them would mean giving up behavior that every app gets, such as reporting the safe area and the keyboard height to JavaScript, or adding that behavior after the first frame, which would make the first frame differ from the settled screen.

`pnpm run bench:first-frame` launches the snapshot mode and the SwiftUI version of a Release build in turn on a booted simulator, and it fails when the median ratio of their counts is above the budget in `scripts/first-frame-budget.json`, which is 1.05. It doesn't run in CI, because the macOS runners are virtual machines that may not expose instruction counters, a question that #21 is checking for the counted benchmark.
