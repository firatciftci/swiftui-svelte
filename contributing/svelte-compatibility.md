# Svelte compatibility

Svelte Native runs Svelte's own runtime tests on every change, and a test may fail only for one of the differences below, each of which follows from drawing native views instead of a DOM. Anything else that behaves differently from Svelte on the web is a bug.

## Svelte 4 syntax

Svelte Native compiles every component in Svelte 5 runes mode, including the components in an app's dependencies, and fails the build on Svelte 4 syntax, such as `export let`, `$:`, `<slot>`, `on:` directives, and `createEventDispatcher`, with an error that names the runes way to write it, which is why Svelte's runtime tests that mix in a legacy component fail.

## `<svelte:head>`

`<svelte:head>` renders nothing, because an app has no document head, and packages that write meta tags still compile; to set a screen's title, use `<sn-screen title>` or `useScreen()` from `@sveltenative/swiftui/kit`.

## `<svelte:document>`, `<svelte:body>`, and DOM-only `<svelte:window>` features

`<svelte:document>` and `<svelte:body>` fail the build, because there is no document or body to listen to, while `<svelte:window>` supports the view's size, the network state, the pixel ratio, and hardware keyboard events, and the rest of its events and bindings fail the build.

## DOM globals

Because the JavaScript runtime has no DOM, `document`, `customElements`, `HTMLElement`, `SVGElement`, `getComputedStyle`, and `window.name` aren't defined, but the web APIs that apps use without a DOM, such as `fetch`, storage, and timers, are there. To reach an element, use `bind:this` and keep in your own state the values you would otherwise read back from the DOM.

## `createRawSnippet`

Svelte rejects `createRawSnippet` under a custom renderer, since it builds its content from an HTML string with DOM methods; write a regular snippet instead, or use `{@html}` when you need a string of markup.

## Whitespace

Text that holds only whitespace becomes a node only inside elements that hold text, such as `p` and `span`. Between other elements, layout comes from the elements themselves, so tests that count the text nodes between blocks see fewer of them. To keep line breaks or spaces inside text, set `whitespace="pre-line"` or `whitespace="pre"`.

## `class` and `style`

The build resolves `class` and `style` into native style attributes, so the host never receives the class string or the style string, and tests that read them back from an element see something else. Write `class` and `style` as you would on the web, and keep any value you need to read in your own state.

## `contenteditable`

Native text fields only edit plain text, so the host ignores `contenteditable`, and `bind:innerHTML`, `bind:textContent`, and `bind:innerText` fail the build. To edit text, use `<input>` or `<textarea>` with `bind:value`; for rich text, keep the content in your own state and render it from there.

## Transitions

Your own transition functions run as they do on the web: each one gets the element's handle (the same one `bind:this` gives) and its parameters, `tick` runs on each frame of the display, and `delay`, `duration`, `easing`, `|global`, skipped intros on mount, and outros that keep the element until they end all behave the same, as do the `introstart`, `introend`, `outrostart`, and `outroend` events. Three things differ: `fade`, `fly`, `scale`, `slide`, and `blur` on an element such as `vstack` or `div` become native transitions that the host plays after Svelte has removed the element, `animate:flip` animates the element around the `{#each}` block, and the keyframes from a `css` function become a native keyframe animation of opacity, translation, scale, rotation, blur, and brightness; the host never receives the other properties or an inline style string. Svelte's own transition functions call `getComputedStyle`, and `animate:` functions other than `flip` measure the layout while it is changing, so they fail the build wherever no native transition applies, except for the `send` and `receive` functions from `crossfade`, which fail when they run.

## Svelte's development checks

When it compiles for a custom renderer, Svelte skips a few development checks: the warning for comparing a state proxy with its original, the errors for rendering a snippet without `{@render}` or calling it with the wrong arguments, the warnings for invalid event handlers, and the fixes the browser's HTML parser makes to SVG attribute names. The gap affects every custom renderer, and the issue stays open in [#213](https://github.com/sveltenative/sveltenative/issues/213) until Svelte fixes it.
