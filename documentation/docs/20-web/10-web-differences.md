---
title: What works differently on the web
---

The web build renders the same components to HTML and CSS, but a few parts of the native vocabulary don't carry over. Each native element that has a web version becomes a Svelte component, HTML elements stay HTML, and SvelteKit renders every screen on the server before the browser hydrates it.

## Elements without a web version

These elements have web versions: `sn-screen`, `sn-stack`, `sn-link`, `sn-tabs`, `sn-tab`, `sn-toolbar`, `sn-toolbar-spacer`, `sn-menu`, `sn-search`, `sn-list`, `sn-section`, `sn-empty`, `sn-label`, `sn-icon`, `sn-context-menu`, `sn-drag-image`, `vstack`, and `hstack`. Every other `sn-` and `ios:` element renders only its children, and `sn-actions` renders nothing, because its actions are for VoiceOver.

The elements with web versions ignore the attributes that exist only on iOS, such as the tokens and scopes of an `sn-search` or the `effect` of an `sn-icon`.

## Modifier attributes

Style elements with `class` and `style`, which the browser applies as CSS. Modifier attributes, which set what CSS can't express (such as `font` for a Dynamic Type text style or `ios:glass-effect` for Liquid Glass), have no effect on the web.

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
