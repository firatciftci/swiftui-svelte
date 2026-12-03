# Svelte features

Svelte Native compiles components with Svelte's custom renderer, so most of Svelte works as it does on the web. This page lists what works, what `svelteNativePreprocess()` translates into native features, and what needs the DOM and fails the build with a message that names the native alternative.

## What works

| Feature                                                                                      | Notes                                                                                                                                              |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runes: `$state`, `$derived`, `$effect`, `$effect.pre`, `$props`, `$bindable`, and `$inspect` | `$inspect` logs through `console.log`, which writes to Xcode's console.                                                                            |
| `{#if}`, `{#each}`, `{#key}`, snippets, and `{@render}`                                      | These work as they do on the web.                                                                                                                  |
| `{#await}`                                                                                   | Shows the pending, then, and catch branches as the promise settles.                                                                                |
| `<svelte:boundary>`                                                                          | Its `failed` snippet replaces the content when a child throws.                                                                                     |
| `await` in components                                                                        | Turn on Svelte's async mode, then a boundary's `pending` snippet shows until the awaited values arrive. See [Async components](#async-components). |
| `{@attach}`                                                                                  | Attachments get the element's native node. Use `bind:this` for a handle with `focus()`, scrolling, and `getBoundingClientRect()`.                  |
| `use:` actions                                                                               | Actions run with the element's native node, which isn't a DOM element, so actions from npm that change the DOM don't work.                         |
| `<svelte:element this={tag}>`                                                                | Renders the native element that `tag` names, such as `sn-label`.                                                                                   |
| Component bindings and `bind:` on elements                                                   | `bind:` on an element covers the attributes that element can bind, as [Elements](elements.md) lists.                                               |
| `class` and `class:`                                                                         | With the [Tailwind CSS](tailwind.md) plugin, utility classes become native attributes.                                                             |

## What svelteNativePreprocess() translates

Svelte's transition and animation directives work in two ways; `svelteNativePreprocess()` turns the built-in ones that have a native equivalent into attributes before Svelte compiles the component:

```svelte
<script lang="ts">
  import { flip } from "svelte/animate";
  import { cubicIn } from "svelte/easing";
  import { fade, fly, scale } from "svelte/transition";
</script>

{#if saved}
  <vstack transition:fade><p>Saved</p></vstack>
  <vstack in:fly={{ y: 20, duration: 300 }} out:fade><p>Details</p></vstack>
  <vstack transition:scale={{ easing: cubicIn, delay: 50 }}><p>New</p></vstack>
{/if}

<vstack>
  {#each items as item (item.id)}
    <vstack animate:flip={{ duration: 200 }}><p>{item.name}</p></vstack>
  {/each}
</vstack>
```

- `fade`, `fly`, `scale`, `slide`, and `blur` from `svelte/transition` become the `transition`, `in`, and `out` attributes. `fade` becomes `opacity`, `fly` moves in from the edge its `x` and `y` point to, `scale` scales, `slide` moves in from the top, or from the leading edge with `axis: "x"`, and `blur` blurs. `fly` and `scale` also fade unless you pass `opacity: 1`, and `slide` always fades as it moves.
- `duration` and `delay` carry over, in milliseconds. The easing becomes the closest native curve: `linear` stays linear, the `In`, `Out`, and `InOut` functions from `svelte/easing` become `easeIn`, `easeOut`, and `easeInOut`, and `backOut`, `elasticOut`, and `bounceOut` become `bouncy`. Other options, such as `start` for `scale` and `amount` for `blur`, have no native equivalent and are ignored.
- The timing becomes the element's `animation` attribute, unless the element already sets one.
- `animate:flip` in a keyed `{#each}` block sets `animated` on the element around the block, so SwiftUI animates the reordering. The `flip` options set that element's `animation`.

Your own transition functions run as they do on the web: each one gets the element's handle, the same one that `bind:this` gives, and its `tick` function runs on each frame of the display. The keyframes from a `css` function become a native keyframe animation of opacity, translation, scale, rotation, blur, and brightness, and the other properties are left out. Svelte's own transitions on other elements, `draw`, and `animate:` functions other than `flip` need `getComputedStyle` or the DOM's layout, so they fail the build, and the `send` and `receive` functions from `crossfade` fail when they run. To get more out of SwiftUI's transitions, such as `push` or combined transitions, use the attributes that [Transitions and animation](elements.md#transitions-and-animation) describes.

### `{@html}`

`{@html}` renders an HTML string with the HTML and SVG tags that the host draws, which lets Markdown renderers and rich text from a CMS work without changes:

```svelte
<script lang="ts">
  import { marked } from "marked";

  let { body }: { body: string } = $props();
</script>

<vstack>{@html marked.parse(body)}</vstack>
```

The string is parsed in JavaScript when it changes, which is why it works the same on every platform. Tags the host doesn't draw, such as `div` or a custom element, are left out, but the text inside them stays. Scripts, styles, forms, embedded frames, and the document `<title>` are dropped along with their content, while the `<title>` inside an SVG stays, because it gives the image its accessible name. Event attributes such as `onclick` are removed, and so is any `href` or `src` whose URL scheme isn't `http`, `https`, `mailto`, `tel`, or `sms`, which keeps the link's text but not the link. To allow your app's own schemes, pass them to the preprocessor with `svelteNativePreprocess({ htmlSchemes: ["myapp"] })`; `parseHtml` and the `Html` component from `@sveltenative/swiftui/html` take the same list as `schemes`. Each tag keeps only its own HTML attributes and the global ones (`class`, `style`, `id`, `title`, `lang`, `dir`, `hidden`, `role`, `aria-*`, and `data-*`), so a string can't set the native attributes that control an element's position or stacking order. The `style` attribute keeps every declaration except `position`, `z-index`, and the inset properties (`inset`, `top`, `right`, `bottom`, and `left`), which stops a string from placing content over the rest of the screen, and `class` applies your app's classes as it does anywhere else. Svelte doesn't sanitize `{@html}` on the web either, so only render strings you trust or have sanitized.

## `<svelte:window>` and `<svelte:head>`

`<svelte:window>` gets the view's size, the network state, and the hardware keyboard from the host:

```svelte
<script lang="ts">
  let width = $state(0);
  let isOnline = $state(true);
  let page = $state(0);
</script>

<svelte:window
  bind:innerWidth={width}
  bind:online={isOnline}
  onkeydown={(event) => {
    if (event.key === "ArrowRight") page += 1;
  }}
/>
```

`bind:innerWidth` and `bind:innerHeight` hold the view's size in points, the same values as `env.viewportWidth` and `env.viewportHeight`, and `onresize` runs when either one changes. `bind:online` follows the network, and `bind:devicePixelRatio` holds the screen's pixels per point. `onkeydown` and `onkeyup` get every key pressed on a hardware keyboard, whichever element has focus. The event has `key`, `code`, and the modifier keys; `code` names the physical key, and for character keys `key` follows a US keyboard layout. A key that stays held down sends one `keydown` and doesn't repeat. Scroll events, bindings, and any other attribute fail the build. To follow scrolling, use `onscrollphase` or `bind:scrollid` on a scrolling `div` or an `sn-list`.

`<svelte:head>` renders nothing, because an app has no document head, so packages that write meta tags still compile. The build notes it once for each of your own files that has one. To set a screen's title, use `<sn-screen title>` or `useScreen()` from `@sveltenative/swiftui/kit`.

## What needs the DOM

These features fail the build, and the error names the native alternative:

| Feature             | Use instead                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| `<svelte:document>` | `onActive`, `onInactive`, and `onBackground` from `@sveltenative/swiftui/app` for app lifecycle events. |
| `<svelte:body>`     | `onclick` or another handler on an element.                                                             |

`$host()` fails the build too, with Svelte's own error, because it only works in custom elements, which need the DOM.

A `<style>` block, the `style` attribute, and `style:` work on native elements. The Vite plugin turns the CSS into native attributes, and the build warns about selectors and properties that have no native equivalent. Packages that ship their own `<style>` blocks get every rule that maps. See [Styling](styling.md).

## Async components

To use `await` in a component's script or markup, turn on Svelte's async mode in `svelte.config.js`, next to the custom renderer:

```js
export default {
  compilerOptions: {
    experimental: {
      async: true,
      customRenderer: "@sveltenative/swiftui/renderer",
    },
  },
};
```

Put the component that awaits inside a `<svelte:boundary>` with a `pending` snippet. The boundary shows the snippet until the awaited values arrive, and its `failed` snippet if one of them rejects:

```svelte
<svelte:boundary>
  <p>{await loadGreeting()}</p>
  {#snippet pending()}
    <progress />
  {/snippet}
  {#snippet failed(error)}
    <p>Couldn't load the greeting.</p>
  {/snippet}
</svelte:boundary>
```

## Linting

The ESLint preset in `@sveltenative/swiftui/eslint` reports browser APIs that the app doesn't have. It covers globals such as `document` and `XMLHttpRequest`, properties such as `window.location`, `window.innerWidth`, and `element.innerHTML`, and changes to `element.style`. It also reports `addEventListener` calls for DOM events and the `navigator` APIs that the app doesn't provide, such as `navigator.geolocation` and `navigator.vibrate`. Each report says what to use instead. [Getting started](getting-started.md) shows how to add the preset.
