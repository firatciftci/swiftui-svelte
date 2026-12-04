# Renderer model

Status: accepted in December 2026, and Svelte Native keeps the SwiftUI-only renderer because the UIKit hybrid failed its kill criterion.

## Question

Svelte updates exactly the nodes that changed, the way a web app mutates the DOM, while SwiftUI re-runs the body of each view whose state changed and diffs the result, so when Svelte drives SwiftUI, the app pays for a diff in Svelte's terms and then for another one in SwiftUI's. UIKit views are the native equivalent of DOM nodes, and both Exact and nitroUI render with UIKit and Android Views instead of SwiftUI and Compose.

This record compares two renderers on the same Svelte bundle:

- SwiftUI only, the renderer on trunk, where every element is a SwiftUI view.
- Hybrid, where a list or a vertical scroll view renders its subtree with UIKit (a `UICollectionView` for the list, and `UILabel`, `UISwitch`, `UIImageView`, and stacks with manual frame layout for the content), and SwiftUI keeps navigation, system chrome, and any element the UIKit path doesn't cover.

## Kill criterion

We wrote this before measuring, and the scenarios come from the benchmark's warm pass, where each number is the median of interleaved rounds on the same simulator.

The hybrid goes forward only if both of these hold:

1. It retires at least 25% fewer instructions than SwiftUI only on creating the 1,000-row list and on creating the 300-entry page, which are the two scenarios where Svelte Native is furthest behind plain SwiftUI.
2. No other measured scenario (update one, update all, toggle all, append one, reverse, clear, the page's update and clear, and scrolling) gets more than 10% worse in instructions or allocations, and scrolling doesn't hitch more.

Otherwise, we keep SwiftUI only and put the effort into the JavaScript side instead.

## Decision

The hybrid fails both conditions, so the renderer stays SwiftUI only:

1. It cuts the instructions for creating the list by 20%, short of 25%; creating the page costs 8% more than with SwiftUI only.
2. Updating every row costs 13% more instructions and twice the allocations, updating one row costs 47% more allocations, and updating every entry on the page costs 21% more instructions.

The prototype is not on trunk, but the branch `renderer-model` at db1c2bbe holds `Sources/SvelteNative/KitRenderer.swift` and `Sources/SvelteNative/KitViews.swift`, which #252 can start from, and building that branch with `SVELTE_NATIVE_RENDERER=hybrid` in the app's environment turns the hybrid on.

## Prototype

On that branch, `NodeShape` picks the UIKit path for a list or a scroll view when the flag is on and the element has no attributes. Each UIKit view observes its own node with `withObservationTracking` and applies a change to itself in a run loop observer that runs just before Core Animation commits, so a changed label sets its own `text` and nothing else runs again. The list keeps the node's children as its data, inserts or deletes rows when the children only grew or shrank at the end, and reloads otherwise, and a row reuses its views when the next row has the same shape. Elements outside the UIKit vocabulary, such as the list's text field, render in a `UIHostingConfiguration` cell or a `UIHostingController`.

It covers text, vertical and horizontal stacks, spacers, toggles, and symbol images, with the attributes that the benchmark uses (font, color, line limit, alignment, spacing, padding, checked state, and symbol name) and skips all the modifier groups.

## Method

- Scenarios: the benchmark in `example/src/Bench.svelte`, whose list has 1,000 rows, where each row is a horizontal stack with a text, a spacer, and a toggle. Its page, which is shaped like the feed reference app, is a scroll view with 300 entries, where each entry is a vertical stack with two texts and a horizontal stack of a symbol and a text. This record's change adds a scroll scenario to each, along with an update of one entry on the page.
- Host: an iPhone 18 Pro simulator with iOS 27.2 on an Apple M5 Pro, a Release build, and JavaScriptCore with `JSC_useJIT=0`, as on devices.
- Rounds: `node scripts/renderer-bench.ts <udid> 5` on the branch builds the app and launches it five times with each renderer, alternating which one goes first, and then three more times each with allocation counting on. The tables show the warm pass's median; in 8 of the 14 scenarios every round came within 3% of that median, and in the rest one round was as much as 13% away from it (the widest were toggling every row, appending a row, and clearing the list), which doesn't change any comparison below.
- Instructions: the instructions that the app process retired (`proc_pid_rusage`), from the change until 600 ms after its first frame. The count covers JavaScript, the bridge, Swift, SwiftUI or UIKit, and Core Animation's commits in the app, but not the render server or the GPU.
- First frame: the count of instructions, which the benchmark reads through `diagnostics.frame()`, runs from the change until the end of the first main run loop pass that commits a frame after the batch arrives; at launch, the count starts when the process starts.
- Allocations: calls to `malloc` and its relatives, which the host counts through libmalloc's `malloc_logger` hook. It installs the hook only with `-CountAllocations`, in separate launches, so that the hook doesn't change the instruction counts. JavaScriptCore's own heap doesn't go through `malloc`; the JavaScript itself is the same in both renderers.
- Scrolling: `diagnostics.scroll()` finds the largest scroll view and moves it 10,000 points at a constant speed over two seconds from a `CADisplayLink`, and it counts a hitch whenever a frame comes more than 1.5 frame durations after the one before it, on a simulator that draws at 60 frames per second.
- Plain SwiftUI: the same scenarios in `NativeBench.swift`, which runs no JavaScript, over three launches.

## Results

Millions of instructions, warm pass:

| Scenario                   | SwiftUI only |  Hybrid | Change | Plain SwiftUI |
| -------------------------- | -----------: | ------: | -----: | ------------: |
| List: create 1,000 rows    |      1,668.6 | 1,328.9 |   -20% |         248.6 |
| List: scroll 10,000 points |      5,528.7 | 1,752.8 |   -68% |       4,477.7 |
| List: update every label   |        166.4 |   188.8 |   +13% |          16.3 |
| List: update one label     |          7.0 |     7.7 |   +10% |           4.3 |
| List: toggle every row     |        237.9 |   186.1 |   -22% |          35.2 |
| List: reverse              |        637.9 |   256.7 |   -60% |         352.9 |
| List: append one row       |        267.9 |    74.2 |   -72% |         126.9 |
| List: clear                |        232.6 |   130.4 |   -44% |          98.5 |
| Idle                       |          6.3 |     6.8 |    +8% |           4.6 |
| Page: create 300 entries   |      2,608.6 | 2,810.4 |    +8% |       1,023.1 |
| Page: scroll 10,000 points |        791.4 |   153.7 |   -81% |         553.6 |
| Page: update every title   |        315.0 |   382.6 |   +21% |         202.0 |
| Page: update one title     |         30.7 |     9.8 |   -68% |          25.0 |
| Page: clear                |        480.9 |   202.5 |   -58% |         144.5 |

First frame, in millions of instructions:

| Scenario                         | SwiftUI only |   Hybrid | Change |
| -------------------------------- | -----------: | -------: | -----: |
| Launch, from the process's start |     26,967.8 | 26,238.5 |    -3% |
| List: create 1,000 rows          |      1,661.5 |  1,322.0 |   -20% |
| List: update one label           |          1.4 |      1.4 |    +0% |
| List: reverse                    |        632.2 |    250.2 |   -60% |
| List: append one row             |        101.5 |     63.6 |   -37% |
| Page: create 300 entries         |      2,604.6 |  2,802.4 |    +8% |
| Page: update one title           |          6.5 |      1.1 |   -83% |

The launch rounds ranged from 25,131 to 27,261 million with SwiftUI only and from 25,155 to 26,346 million with the hybrid, so the two don't differ at launch, where the list has only two rows.

Allocations, warm pass, median of three:

| Scenario                   | SwiftUI only |  Hybrid | Change |
| -------------------------- | -----------: | ------: | -----: |
| List: create 1,000 rows    |      153,161 |  47,088 |   -69% |
| List: scroll 10,000 points |    1,103,500 | 379,054 |   -66% |
| List: update every label   |        4,033 |   8,746 |  +117% |
| List: update one label     |          290 |     426 |   +47% |
| List: toggle every row     |       12,763 |   4,779 |   -63% |
| List: reverse              |      110,008 |  24,209 |   -78% |
| List: append one row       |       50,920 |   7,118 |   -86% |
| List: clear                |       19,947 |   6,502 |   -67% |
| Idle                       |          303 |     417 |   +38% |
| Page: create 300 entries   |      648,233 | 415,209 |   -36% |
| Page: scroll 10,000 points |       27,855 |  12,236 |   -56% |
| Page: update every title   |       63,691 |  76,521 |   +20% |
| Page: update one title     |          632 |     678 |    +7% |
| Page: clear                |        9,808 |  14,311 |   +46% |

When the list scrolled 10,000 points, SwiftUI only dropped one frame (16.7 ms of hitches) in the median round and three in the worst, with the hybrid dropping none. On the page, SwiftUI only dropped one frame in one round of five, with the hybrid dropping none.

## What the numbers say

- Creating the list is expensive, and SwiftUI is not the cause: most of the cost is JavaScript, which is the same in both renderers. Plain SwiftUI creates the list for 249 million instructions, and the hybrid saves only 340 million of the 1,669 million that Svelte Native costs with SwiftUI only. On the page, UIKit costs more than SwiftUI: in a Time Profiler trace of the hybrid creating the page, about a third of the main-thread time went to creating views and adding them to the hierarchy, a quarter to measuring labels, and a quarter to drawing labels into their layers, all inside the app's process. SwiftUI draws text without a `UIView` for each element, and the render server does some of its drawing, which these counts leave out.
- SwiftUI is what makes structural changes and scrolling expensive, and plain SwiftUI pays nearly as much for them as Svelte Native does. Scrolling the list cost plain SwiftUI 4,478 million instructions and Svelte Native on SwiftUI 5,529 million, against 1,753 million for the hybrid. Appending a row, reversing the list, scrolling the page, and changing one entry on the page each cost the hybrid less than half of what they cost SwiftUI only, and less than they cost plain SwiftUI. Clearing the list or the page also cost the hybrid less than SwiftUI only, but more than plain SwiftUI.
- Updates in place are cheap either way, and the hybrid costs slightly more, because it invalidates a self-sizing cell's size on every label change and redraws each label inside the app's process.

The second diff does cost real work, but that cost shows up only in a list's structural changes and in scrolling, not in creating or updating content, and a second renderer would cost more than that buys in the scenarios where most screens spend their time.

## What adopting the hybrid would cost

- Every element would need a second implementation in UIKit, and the prototype covers 6 of the 87 elements it was measured against and none of the modifier groups. Accessibility, Dynamic Type (the prototype caches fonts at first use), right-to-left layout, inheritance from the environment (tint, color scheme, and fonts from ancestors), animations and transitions (`NodeStore` drives them through SwiftUI transactions, which UIKit views ignore), focus, presentations, and list features such as sections, selection, editing, swipe actions, and refresh would all need UIKit versions.
- The prototype's stacks approximate SwiftUI's spacing and sizing, and identical frames in both renderers would need one layout engine, which the layout engine record proposes for `div`.
- Every test would have to run in both renderers, one pass for each. Each element's behavior would need checking in both paths, and the seams between them, where SwiftUI sits inside UIKit cells and UIKit sits inside SwiftUI screens, would need tests of their own.
- On Android the work would be twice that: Compose re-runs composable functions and diffs their output the same way SwiftUI does, and Android Views are the equivalent of the DOM there, which is what nitroUI uses. A hybrid on Android would use `RecyclerView` and `TextView` for lists and text and Compose for Material controls and chrome, since Material 3's newest components ship for Compose. The hybrid would mean four renderers across the two platforms, with a `ComposeView` or an `AndroidView` at each seam, and hosting Compose inside `RecyclerView` items has a cost of its own. Since there's no Android host yet, none of this has been measured.

## Follow-ups

- Find out why a structural change to a SwiftUI `List` costs so much: appending one row costs 268 million instructions with SwiftUI only, 127 million in plain SwiftUI, and 74 million in the hybrid. The place to start is `Rows`, whose `ForEach` over `renderedChildren` hands SwiftUI the whole array of children on every change.
- Prototype a recycling `list` backed by `UICollectionView` as an element of its own, with its own kill criterion (#252), since scrolling and structural changes are where it wins and where long lists spend their time.
- Count the render server's instructions in the benchmark harness, so that the comparison includes the work that SwiftUI moves out of the app's process.
- Measure Compose against Views on the same scenarios once the Android host exists.
- Delete the `renderer-model` branch once these follow-ups no longer need it as a baseline.

## Reproducing

- On trunk, `node scripts/renderer-bench.ts <udid> 5` builds the benchmark and the app, runs the rounds on the simulator with that UDID, and prints the tables for the current renderer, with the instruction, first-frame, scrolling, and allocation columns used above.
- For the comparison above, check out `renderer-model` at db1c2bbe and run the same command, which runs both renderers.
- `xcrun simctl launch --console-pty <udid> com.example.SvelteHost -NativeBench` runs the plain SwiftUI version and prints `NATIVE` lines.
