# Renderer model

Status: measuring, December 2026.

## Question

Svelte updates exactly the nodes that changed, the way a web app mutates the DOM, while SwiftUI re-runs the body of each view whose state changed and diffs the result, so when Svelte drives SwiftUI, the app pays for a diff in Svelte's terms and then for another one in SwiftUI's. UIKit views are the native equivalent of DOM nodes, and both Exact and nitroUI render with UIKit and Android Views instead of SwiftUI and Compose.

This record compares two renderers on the same Svelte bundle:

- SwiftUI only, today's renderer, where every element is a SwiftUI view.
- Hybrid, where a `list` or a vertical `scrollview` renders its subtree with UIKit (a `UICollectionView` for the list, and `UILabel`, `UISwitch`, `UIImageView`, and stacks with manual frame layout for the content), and SwiftUI keeps navigation, system chrome, and any element the UIKit path doesn't cover.

## Kill criterion

We wrote this before measuring, and the scenarios come from the H0 benchmark's warm pass, where each number is the median of interleaved rounds on the same simulator.

The hybrid goes forward only if both of these hold:

1. It retires at least 25% fewer instructions than SwiftUI only on creating the 1,000-row list and on creating the 300-entry page, which are the two scenarios where Svelte Native is furthest behind plain SwiftUI.
2. No other measured scenario (update one, update all, toggle all, append one, reverse, clear, the page's update and clear, and scrolling) gets more than 10% worse in instructions or allocations, and scrolling doesn't hitch more.

Otherwise, we keep SwiftUI only and put the effort into the JavaScript side instead.
