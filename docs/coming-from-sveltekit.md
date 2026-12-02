# Coming from SvelteKit

A Svelte Native app is a Svelte 5 app whose routing works like SvelteKit's, except that it runs on the device. Components, runes, snippets, `load` functions, and `$app/navigation` work the way you already know them. What changes is the markup, which draws native views instead of HTML, the styling, and the server, which the app doesn't have.

## What carries over

- Svelte components, runes, snippets, `{#each}` and `{#await}`, and transitions work here, with transitions playing as native animations. [Svelte features](svelte-features.md) lists the few features that need the DOM.
- Routes use `src/routes` with `+page.svelte`, `+layout.svelte`, `+error.svelte`, and `load` functions in `+page.ts` and `+layout.ts`, plus params, matchers, and `hooks.client.ts`. Each page is a screen on a native navigation stack, so the back button, swipe to go back, and deep links work without any code (see [Routing](routing.md)).
- The `$app` modules `$app/navigation`, `$app/state`, `$app/paths`, `$app/environment`, and `$app/forms` resolve to the Svelte Native versions, and the app has no `$env` modules, while Vite's `import.meta.env` works as it does in any Vite build.
- The Web APIs `fetch`, `WebSocket`, `localStorage`, IndexedDB, and `crypto` work, and the details are in [Web APIs](web-apis.md).
- TanStack Query, tRPC, oRPC, and Better Auth run with the setup described in [Libraries](libraries.md), and [Svelte packages](ecosystem.md) lists which packages from svelte.dev run.

## Markup

Since the app draws SwiftUI views, there's no `<div>`, so you use these elements instead. The form controls keep their HTML names, and `<input>` picks the native control with its `type`:

| On the web                          | In Svelte Native                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `<div>` for layout                  | `<vstack>`, `<hstack>`, or `<zstack>`                                                     |
| `<p>`, `<h1>`, `<span>`, `<strong>` | The same tags, which draw text                                                            |
| `<button onclick>`                  | `<button onclick>`                                                                        |
| `<a href="/todos/2">`               | `<Link href="/todos/2">` from `@sveltenative/swiftui/kit`                                 |
| `<input>`                           | `<input>`, and `type` picks a text field, toggle, slider, date picker, or other control   |
| `<textarea>`                        | `<textarea>`                                                                              |
| `<select>` and `<option>`           | `<select>` and `<option>`, with `<optgroup>` for groups                                   |
| `<form>`                            | `<form>` as a settings-style form                                                         |
| `<label>` and `<output>`            | `<label>` and `<output>` drawn as rows of a form                                          |
| A long `<ul>`                       | `<sn-list>`                                                                               |
| `<img src>`                         | `<img src>`, which loads remote images and caches them                                    |
| `{@html}`                           | `<p markdown>`                                                                            |

`bind:value`, `bind:checked`, and `bind:focused` work on the native controls, and the [element reference](reference.md) lists every element, including the HTML and SVG tags that Svelte Native draws.

## Styling

Style an element with modifier attributes, such as `padding`, `background`, and `radius`, with CSS in a `<style>` block or the `style` attribute, or with [Tailwind](tailwind.md) classes. There's no CSS engine on the device: The Vite plugin turns CSS and classes into the same attributes at build time, and media queries such as `prefers-color-scheme` and the `dark:` and width variants follow the device. Selectors that need the document, such as `+` and `::before`, have no native equivalent, and the build warns about them (see [Styling](styling.md)).

## No server

Everything runs on the device; there are no `+page.server.ts` or `+server.ts` files, server hooks, form actions, or remote functions, and the build stops with an error if `src/routes` has a server file, but you can call your own API with `fetch` from a `load` function. To build a native app beside a SvelteKit app, `npx sv add @sveltenative/sv` adds one in a `native` folder, and the two apps share `src/lib` (see [Getting started](getting-started.md#add-an-app-beside-a-svelte-or-sveltekit-app)).

[Differences from SvelteKit](routing.md#differences-from-sveltekit) lists the other differences, such as layouts that remount on each screen and a separate stack for each tab.
