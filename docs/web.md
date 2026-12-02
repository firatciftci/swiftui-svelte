# The web

The same app that runs on iOS can also run in a browser, and the web build uses the same `main.ts`, the same routes, and the same components as the native build, with no per-platform branches. The `sn-` elements become Svelte components that render HTML and CSS, and SvelteKit renders every page on the server before the browser hydrates it.

## Set up the web build

Install SvelteKit, the Svelte Vite plugin, and the Lucide icon set:

```sh
ni -D @sveltejs/kit @sveltejs/vite-plugin-svelte @iconify-json/lucide
```

If the app uses Tailwind, install `@tailwindcss/vite` as well.

Add a second Vite config for the web, next to the native one:

```ts
// vite.web.config.ts
import { svelteNativeWeb } from "@sveltenative/swiftui/web";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelteNativeWeb({ css: "src/app.css" })],
});
```

Then run it with Vite:

```sh
vite dev --config vite.web.config.ts
vite build --config vite.web.config.ts
```

`svelteNativeWeb()` sets up SvelteKit, the Svelte compiler, and Tailwind on its own, so the web config shouldn't also include `svelteNative()` or `svelte()` (the plugin stops the build if it finds either one), and it takes these options:

- `entry`: the file that calls `mountApp`, which defaults to `src/main.ts`, with the routes taken from the folder it's in.
- `css`: the app's stylesheet; when it's set, the plugin runs Tailwind through `@tailwindcss/vite` and adds the stylesheet to every page.
- `adapter`: a SvelteKit adapter, such as `@sveltejs/adapter-node` or `@sveltejs/adapter-static`.
- `icons`: `defaultSet`, `aliases`, and `include`, described in [Icons](#icons).
- `svelte`: `extensions` and `preprocess` for the Svelte compiler.
- `kit`: any other SvelteKit option.

Files in `static/` are served as they are.

## Navigation

Navigation works the way it does in the native app: a link pushes a screen onto the current stack, and the browser's Back and Forward buttons move through that stack. The URL always shows the screen on top, so opening a URL in a new tab shows the same screen, with its tab's root screen underneath. The back button in the screen's header goes to that root screen and stays in the app (sheets and full-screen covers open as `<dialog>` elements).

Links, back buttons, and menus work before JavaScript loads, and the server renders each screen's header, title, toolbar, and tab bar. `load` functions run on the server first and then again in the browser before it hydrates, and the browser run reuses the responses the server already fetched.

## Icons

`sn-icon` takes the same SF Symbol names as on iOS, and the web build maps each name to a [Lucide](https://lucide.dev) icon and draws it as inline SVG, bundling only the icons the app uses; native builds don't include any of this code.

To use an icon from another [Iconify](https://icon-sets.iconify.design) set, install its `@iconify-json/` package and write the name with the set's prefix, such as `mdi:home`. To swap in a different icon for an SF Symbol name, map it in `icons.aliases`:

```ts
import { svelteNativeWeb } from "@sveltenative/swiftui/web";

svelteNativeWeb({ icons: { aliases: { "star.fill": "mdi:star" } } });
```

The build finds icon names by reading the app's source files, which means a name built at runtime has to be listed in `icons.include`.

## Accessibility

Menus are menu buttons with arrow-key navigation and typeahead, tabs use the tabs pattern, and lists and sections are HTML lists, all as the WAI-ARIA Authoring Practices describe. The app's `announce()` calls go to a live region that screen readers read out.

## What's different on the web

- Only these elements have web versions so far: the `sn-` app elements, `vstack`, `hstack`, `zstack`, `spacer`, `txt`, `textfield`, `navlink`, `sheet`, and `fullscreencover`; other `sn-` and `ios:` elements render only their children.
- Modifier attributes that CSS can't express have no effect.
- Native modules reject their calls with the error code `"unavailable"`.
- `onMemoryWarning` and `onOpenURL` never fire.
