# Web target

The web target renders a Svelte Native app in a browser through Svelte's DOM runtime, with the same app entry and the app's components using the same `sn-` elements, such as `sn-stack`, `sn-tabs`, and `sn-list`. Each one draws itself with HTML, CSS, and a few custom elements.

## Set up

Add `svelteNativeWeb` next to `svelte()` in your Vite config, and import the Tailwind stylesheet as a virtual module from your entry file:

```ts
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { svelteNativeWeb } from "@sveltenative/swiftui/dom/vite";

export default defineConfig({
  plugins: [
    svelte(),
    svelteNativeWeb({ css: "src/app.css", sources: ["src"] }),
  ],
});
```

Then import `virtual:sveltenative/web.css` in the entry file, next to `mountApp`, and the plugin points `@sveltenative/swiftui` at the web runtime, so `mountApp(App)` works unchanged.

## Navigation

A link with a `#` fragment that names a screen pushes that screen inside its `sn-stack`:

```svelte
<sn-stack>
  <sn-screen id="inbox" heading="Inbox">
    <a href="#message-1">Welcome</a>
  </sn-screen>
  <sn-screen id="message-1" heading="Welcome">…</sn-screen>
</sn-stack>
```

The stack keeps the browser history in step with its screens, so the back and forward buttons pop and push screens. A screen opened from a link moves focus to itself, and the transitions turn off when the user prefers reduced motion. Every screen in a stack stays in the document, so a deep link such as `/#message-1` opens that screen on top of the first one.

## Presentations

A `dialog` with a `presentation` attribute opens as a modal sheet when its `open` attribute is set. The `presentation` value sets the look: `sheet` slides up from the bottom and `full-screen` fills the window. A `dialog` with `role="alertdialog"` opens as a centered alert. Listen for `close` so you can clear your own state when the user dismisses the dialog with Escape.

## Icons

`sn-icon` takes a `name` with an optional icon set prefix, such as `lucide:heart`. A name without a prefix uses the default set, which is Lucide on the web. The web target draws icons as inline SVG from the set's JSON data, and it draws nothing for a name the set does not have.

## Appearance

The system colors follow the user's light or dark setting through `prefers-color-scheme`. Sizes use `rem`, so they grow with the user's default font size, and you can set the root font size to test larger text.

## Limits

The web target does not yet render the full catalog, and path-based routes through the Svelte Native router do not work in the browser yet. Only Lucide ships with the web target; other icon sets arrive as plugins in a later release. The elements draw their chrome with JavaScript, so until the app's scripts run, the page shows only the markup.
