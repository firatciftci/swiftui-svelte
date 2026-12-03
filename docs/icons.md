# Icons

`<sn-icon>` draws an icon from an icon set, and on Apple platforms, SF Symbols stay native and keep their weights, scales, variable values, rendering modes, and effects. Vector sets (Lucide, Hugeicons, Material Symbols, and your own SVG folder) are drawn as native paths, so an icon takes the same color and size modifiers as text.

## Name icons by set

Every icon name starts with its set's prefix, followed by a colon, like this:

```svelte
<sn-icon name="sf:heart.fill" label="Favorite" />
<sn-icon name="lucide:heart" label="Favorite" />
<sn-icon name="hugeicons:favourite" label="Favorite" />
<sn-icon name="material-symbols:favorite" label="Favorite" />
<sn-icon name="app:logo" label="Logo" />
```

A name can also be an alias, such as `favorite`, which maps to one icon per set so the same name works on every platform. A name without a prefix and without a matching alias uses the platform's default set.

## Configure the sets

List the sets in the `icons` option of `svelteNative()`, in `vite.config.ts`:

```ts
import { svelteNative } from "@sveltenative/swiftui/vite";
import {
  folder,
  hugeicons,
  lucide,
  materialSymbols,
  sf,
} from "@sveltenative/swiftui/icons";

export default {
  plugins: [
    svelteNative({
      entry: "src/main.ts",
      outFile: "ios/MyApp/JavaScript/app.js",
      icons: {
        sets: [
          sf(),
          lucide(),
          hugeicons(),
          materialSymbols(),
          folder("src/icons"),
        ],
        default: { ios: "sf" },
      },
    }),
  ],
};
```

The Iconify sets come from the `@iconify-json` packages, which are optional peer dependencies; install only the ones you use:

```sh
npm install -D @iconify-json/lucide
```

`folder("src/icons")` makes every `.svg` file in that folder an icon, named by its file name under the `app:` prefix, and a second argument lets you pick a different prefix.

## Choose a default set per platform

`default` names the set that an unprefixed name or an alias uses on each platform, and the platforms listed in `default` are the ones the app targets, though right now only `ios` draws icons. When the app sets no `icons` option at all, the plugin uses `sf` on iOS and `material-symbols` on Android and the web, and it checks icons only for the platform it builds; on Android and the web, that default needs the `@iconify-json/material-symbols` package.

## Override one icon on one platform

To override `name` on one platform, set an attribute named after that platform:

```svelte
<sn-icon name="lucide:heart" ios="sf:heart.fill" label="Favorite" />
```

## Build errors

The compiler collects every icon name written as text in a template and bundles only those icons. An icon that can't resolve on a platform the app targets fails the build, with an error that names the icon and the platforms. Give the icon an alias, add a platform override, or add a set that covers those platforms.

The compiler also collects each name in a conditional, such as `name={pinned ? "sf:pin.fill" : "sf:pin"}`, and an SF Symbol name resolves on iOS even when the compiler didn't see it, because SF Symbols need no bundled data. Any other name computed at run time, such as `name={icon}` for a vector icon, can't be checked at build time, so list it in `include` to bundle and check it:

<!-- fragment -->

```ts
icons: {
  sets: [sf(), lucide()],
  default: { ios: "sf" },
  include: ["lucide:star", "lucide:bell"],
},
```

TypeScript narrows `name` to the aliases, the configured prefixes, and the names in `include`, and an unprefixed name that isn't an alias is a type error.

Every element that shows an icon takes an icon name, as `sn-icon`'s `name` and the `icon` of `sn-label`, `sn-tab`, `sn-menu`, `sn-empty`, and `option` do, and the same goes for the `icon` field of a search token, a tip, and a `<Router>` tab, and the compiler also collects a name written as text in such an object inside a template, such as `tokens={[{ label: "Fruit", icon: "lucide:apple" }]}`. On iOS, tab bars, menus, pickers, search tokens, and tips show a vector icon as a template image in the tint color, just as they show an SF Symbol.

The compiler only reads the app's own source folder, so it never sees the icon names inside a library's components. An SF Symbol name in a library component still resolves on iOS, because it needs no bundled data, but a vector icon name needs an entry in the app's `include`, so a library that draws vector icons should tell its users which names to add there.

## Icons in labels

An `sn-label` takes the same names in its `icon` attribute, so `<sn-label title="Inbox" icon="lucide:inbox" />` draws a Lucide icon beside its title. If you want to draw a label's icon yourself, put an `sn-icon` without a `name` inside the label, with its children becoming the icon.

## Size, color, stroke width, and labels

- `size` sets the side length in points, which an SF Symbol uses as its font size and a vector icon uses as its frame.
- Icons take their color from the same modifiers as text, such as `color="pink"` or a Tailwind text class.
- `strokewidth` sets the stroke width of a vector icon in the icon's own units, and since most sets use a 24-unit grid, `strokewidth={1}` draws a lighter line, while SF Symbols ignore it.
- `label` sets the VoiceOver label; a vector icon without one is hidden from VoiceOver.

## Aliases

The built-in table covers common names such as `favorite`, `search`, `settings`, `share`, and `warning`, and you can add or change entries in the `aliases` option. An entry you add extends the table, while an entry with the same name replaces the built-in mapping for the sets you list:

<!-- fragment -->

```ts
icons: {
  sets: [sf(), lucide()],
  default: { ios: "sf" },
  aliases: {
    favorite: { sf: "star.fill", lucide: "star" },
    brand: { sf: "sparkles", lucide: "sparkles" },
  },
},
```

## Your own sets

A set is an object with a `prefix` and a `resolve(name)` function, which returns either a system symbol, `{ kind: "symbol", name }`, or vector data, `{ kind: "vector", icon }`. Use `iconify("prefix", "@iconify-json/package")` for any other Iconify set, including paid ones, and write an object for anything else.

## Platforms

Vector icons draw on iOS for now, and Android and the web will draw the same icon sets once their hosts ship.
