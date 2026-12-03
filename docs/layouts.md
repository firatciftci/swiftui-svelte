# Layouts for every iPhone

iPhone screens no longer come in one shape. The iPhone Duo folds: closed, its outer display is 466 by 678 points, with the camera and the status area along the trailing edge, and open, its inner display is 669 by 951 points. On the open Duo and on iPad, the app can share the screen with another app. A layout that works everywhere picks its arrangement from the space the app has, not from the kind of device it runs on.

<img src="../.github/assets/duo-closed.webp" width="233" alt="The example app's to-do list on a closed iPhone Duo, with the status area at the top of the trailing edge and the tab bar running down the trailing edge">

## Choose a layout from the space you have

`env` reports the space the app's view has right now, and it updates whenever that changes, such as when the user opens the Duo or resizes a window:

- `horizontalSizeClass` and `verticalSizeClass` are SwiftUI's size classes, `compact` or `regular`.
- `viewportWidth` and `viewportHeight` are the size of the `SvelteView` in points.

```svelte
<script lang="ts">
  import { env } from "@sveltenative/swiftui/env";
</script>

{#if env.horizontalSizeClass === "regular"}
  <hstack alignment="top">
    <Inbox />
    <Message />
  </hstack>
{:else}
  <Inbox />
{/if}
```

Tailwind's width variants, such as `md:`, follow `viewportWidth`, and container variants, such as `@md:`, follow the width of a `div`, so both adapt the same way. When only part of the screen should change, `onresize` on any element gives you that element's size.

`env.idiom` says what kind of device the app runs on, so it can't tell a closed Duo from an open one, or a full-screen iPad app from one in Split View. `sveltenative doctor` warns when your code compares it with `phone` or `pad`.

## Let the safe area move

The safe area isn't the same on every edge: on the closed Duo, the app's view is 382 by 644 points, and the 84 points along the trailing edge hold the camera, the status area, and the app's bars. Prefer an `sn-list`, a `form`, or a scrolling `div` over fixed padding, since each one keeps its content inside the safe area on every edge. When you place content yourself, read `leading` and `trailing` from `env.safeAreaInsets` as well as `top` and `bottom`.

## Expect vertical bars

On the closed Duo, an `sn-tabs`'s tab bar and an `sn-screen`'s toolbar buttons and back button run down the trailing edge instead of across the top and bottom. Standard bars move on their own, so use `sn-tabs`, `sn-toolbar`, and `sn-screen` rather than building a bar out of an `hstack` pinned to the bottom of the screen, and an `sn-tabs` with `variant="sidebarAdaptable"` can also take `defaultplacement="sidebar"` to start as a sidebar where there's room.

## Share the screen

When the app runs next to another app, its view gets only part of the screen, and its horizontal size class can change from `regular` to `compact`. Because `env` updates on every change, a layout written against size classes and `viewportWidth` follows along without extra code. Leave `UIRequiresFullScreen` out of the app's Info.plist, as the template does, so that the system can resize the app.

## Lay out two parts

An `ios:arrangement` puts a `primary` and a `secondary` part side by side when there's room, such as on the open Duo, and one above the other when there isn't. Its `overlay` variant layers the primary part over the secondary one, like player controls over a video. [Elements](elements.md) covers its attributes.

## Keep content off the fold and the camera

`onreservedregionschange` on any element reports the parts of the screen that the device reserves and that overlap the element: `division` for the open Duo's fold, and `occlusion` for the camera and the status area. `env.reservedRegions` reports the same regions for the whole view. Each region has its frame in points and the margins that the system asks you to keep clear around it. `env.hinge` says whether the Duo is `closed`, `partiallyOpen`, or `fullyOpen`, with the hinge's angle in degrees, and it's `null` on a device without a hinge. Both need iOS 27.1 or later.

## Leave room for larger text

Text grows with Dynamic Type, and at the accessibility sizes a screen that fit at the default size can be several times taller than the display. An `sn-screen` doesn't scroll by itself, so SwiftUI squeezes content that doesn't fit, which cuts text that should wrap down to one line with an ellipsis. Put a screen's content in a `<div class="overflow-y-auto">`, or use an `sn-list` or a `form`, which already scroll.

To check, run the app at the largest text size. Add `-UIPreferredContentSizeCategoryName UICTContentSizeCategoryAccessibilityXXXL` to the arguments in your Xcode scheme, or change the text size from Environment Overrides in Xcode's debug bar while the app runs.

## Try it in the simulator

Xcode's iPhone Duo simulator starts closed. Run your app on it with `sveltenative ios --simulator "iPhone Duo"`, then fold and unfold it from Xcode's Device Hub to check both displays.
