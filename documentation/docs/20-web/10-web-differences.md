---
title: What works differently on the web
---

The web build renders the same components to HTML and CSS, but a few parts of the native vocabulary don't carry over. Each native element that has a web version becomes a Svelte component, HTML elements stay HTML, and SvelteKit renders every screen on the server before the browser hydrates it.

## Elements without a web version

These elements have web versions: `sn-screen`, `sn-stack`, `sn-link`, `sn-split`, `sn-tabs`, `sn-tab`, `sn-toolbar`, `sn-toolbar-spacer`, `sn-menu`, `sn-search`, `sn-list`, `sn-section`, `sn-table`, `sn-table-column`, `sn-table-row`, `sn-empty`, `sn-label`, `sn-icon`, `sn-context-menu`, `sn-drag-image`, `vstack`, and `hstack`. Every other `sn-` element renders only its children, and `sn-actions` renders nothing, because its actions are for VoiceOver.

An `sn-table` renders as an HTML `<table>`, with its column titles in a `<thead>` and its rows in a `<tbody>`. When the table has `selection`, `onselectionchange`, or `multiple`, it becomes an ARIA grid: the arrow keys, Home, and End move between rows, and in a table that selects one row, the selection follows the focused row. In a table with `multiple`, a click or Space adds or removes a row, Shift with a click or an arrow key selects the range from the last row you picked, and Control-A or Command-A selects every row. When the window is narrower than 48rem, the table hides its headers and shows only its first column, as it does on iPhone.

An `sn-split` whose columns are `sn-screen` or `sn-stack` elements works as it does on iPad when the window is at least 768 pixels wide, with its columns side by side, `visibility` picking the columns that show, and a sidebar button in the leading column's bar changing `visibility`. In a narrower window, it shows only the `compactcolumn`, with a back control to the column before it, and the browser's Back button also returns to that column. An `sn-link` with a `value` in a column shows the next column, which is how a link in the sidebar opens the detail. The sidebar column is a `navigation` landmark and the detail column is the `main` landmark, even in the HTML that the server renders.

The elements with web versions ignore the attributes that exist only on iOS, such as the tokens and scopes of an `sn-search` or the `effect` of an `sn-icon`.

## Platform elements

In a web build, `platform` from `@sveltenative/core/platform` is `"web"`, and as in an Android build, an `ios:` or `android:` element or attribute fails the build with an error that names its line, unless it sits inside an `{#if}` that rules out the web, such as `{#if platform === "ios"}`, or in a file named for its platform, such as `Tip.ios.svelte`. The web build leaves those elements out, so they render nothing, and an import of `Foo.svelte` picks `Foo.web.svelte` when that file exists.

## Modifier attributes

The web build turns most modifier attributes into CSS on the element itself, so the HTML that the server renders already carries them. A value that's fixed in the markup, such as `padding={16}`, becomes part of the element's `style` attribute at build time, and a value that changes with state, such as `opacity={faded ? 0.5 : 1}`, updates the style at run time. The modifiers come after the element's own `style`, so they win over it, as they do on iOS. Lengths are in CSS pixels, which match iOS points; a bare `padding` adds 16 pixels, and named colors such as `red`, `secondary`, and `systemGray` use their iOS light and dark values. A value that the web build can't check as a whole CSS value, such as a color with `url(` or a `;` in it, adds no style at all. On an element that isn't a form control, `disabled` works as it does on iOS: it sets `aria-disabled` and turns off pointer events, disables the form controls inside the element, and gives the links and other focusable elements inside it `aria-disabled` and a `tabindex` of -1, so the keyboard can't reach or activate them while screen readers still read them as dimmed, and turning `disabled` off restores them. `focusable` sets `tabindex`.

Some values draw nothing on the web: a negative `padding`, a `clipshape` path, a mesh gradient, a color's `.gradient`, and a linear gradient whose start and end points aren't opposite each other. Materials draw as a blurred, translucent fill, corners are circular rather than continuous, and a `circle` clip shape also clips the element's box shadow.

The package's `src/dom/unsupported.json` lists the modifiers that have no effect on the web, along with the reason for each. They include the animation attributes such as `transition`, `phases`, and `matchedid`, and `pressed` and `hovered` (whose looks you can set with the `active:` and `hover:` classes), as well as `brightness`, `cornerstyle`, `framealignment`, `position`, `fontname`, and `fontfallbacks`.

## Tailwind classes

When you pass `svelteNativeWeb()` a `tailwind` option, which takes the same options as the native `tailwind()` plugin, the web build checks the app's classes the way the native build does. It warns about each class that native can't draw, or fails the build when `strict` is set, so that a class the web build accepts also works on iOS.

## Server-only modules

A Svelte Native app has no server, so the SvelteKit checks that stop browser code from importing `$lib/server` modules and `*.server.*` files don't apply to the app's own files in a web build, just as those checks don't exist in a native build. Since the web build bundles those files into the code that runs in the browser like any other module, you should keep secrets out of them.

## Native modules

There is no native host in a browser, so every call to a native module rejects with a `NativeError` whose `code` is `"unavailable"`; catch it where the app can go on without the module:

```ts
import { haptics, NativeError } from "@sveltenative/core/native";

export async function tick(): Promise<void> {
  try {
    await haptics.selection();
  } catch (error) {
    if (!(error instanceof NativeError && error.code === "unavailable"))
      throw error;
  }
}
```
