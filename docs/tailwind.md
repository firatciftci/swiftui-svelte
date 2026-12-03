# Tailwind CSS

Svelte Native reads Tailwind CSS utility classes on native elements and turns them into native attributes at build time. A `vstack` with `class="p-4 bg-white dark:bg-neutral-800"` gets padding, a background color, and a dark mode color. The app ships no CSS engine to the device.

## Set up Tailwind

Add `tailwindcss` and `postcss` as dev dependencies. Create a stylesheet that imports Tailwind and the Svelte Native theme, then add the plugin to `vite.config.ts` next to the `swiftui` plugin:

```ts
import { tailwind } from "@sveltenative/swiftui/tailwind";

export default {
  plugins: [tailwind({ css: "src/app.css", sources: ["src"] })],
};
```

```css
@import "tailwindcss";
@import "@sveltenative/swiftui/tailwind/theme.css";
```

The theme adds the platform variants and the native utilities described below. The same class strings also work in a browser build, where plain Tailwind applies them.

The plugin takes these options:

- `css` is the stylesheet that imports Tailwind and holds your `@theme` values.
- `sources` lists the folders to scan for class names. The default is `["src"]`.
- `fonts` maps a font family name to a PostScript font name. See [Fonts](#fonts).
- `ignore` is a list of class names, or `*` patterns such as `underline-offset-*`, that you accept losing. The plugin doesn't warn about them. See [Unsupported utilities](#unsupported-utilities).
- `strict` turns every unsupported or unknown class into a build error instead of a warning. The error lists each class and the file it's in. Classes in `ignore` are still allowed. The default is `false`.

## How classes apply

At build time, the plugin scans your source for class names, compiles them with Tailwind, and records the native attributes each one sets. At runtime, an element looks up its classes in that table.

Write each class name in full in your source. A name built at runtime, such as `` `bg-${color}` ``, is not in the table, so the build can't find it, and development builds warn about it.

When an attribute appears in both the `class` and the element itself, the element's attribute wins:

```svelte
<vstack class="p-4" padding={0}>
  <p>No padding</p>
</vstack>
```

This stack has no padding. The order of classes in the string doesn't matter, as in a browser: when two utilities set the same attribute, the one that comes later in Tailwind's stylesheet wins. So `p-2 p-4` and `p-4 p-2` both pad by 16 points, and `cn` and `twMerge` give the same result they give on the web. Add `!` to a utility, such as `!p-0`, to make it win.

`margin`, `container`, `axis`, `boxsizing`, and `linebox` exist so that Tailwind classes can set them. They're public and they work by hand, but the classes are how you're meant to use them, and their values follow CSS rather than SwiftUI.

## Variants

- `dark:` applies when the app's color scheme is dark. The app follows the device's Dark Mode setting unless you choose a mode with `ModeWatcher`, in which case the choice wins.
- `sm:`, `md:`, `lg:`, and the other width variants apply when the window is at least that wide. Widths are in points, and they use Tailwind's default breakpoints. The window width changes when the user opens or closes an iPhone Duo, or resizes the app's window on iPad or Mac.
- `@sm:`, `@md:`, `@max-xs:`, and the other container variants apply based on the width of a container. See [Container queries](#container-queries).
- `hover:` applies while the pointer is over the element, and `active:` applies while the element is pressed. They map to the `hovered` and `pressed` states. `hover:` works on any element. `active:` works on a `button`, on an element with an `onclick`, `onlongpress`, or `onpointerdown` handler, and on anything inside one of those.
- `disabled:` applies while the element is disabled.
- `motion-safe:` and `motion-reduce:` follow the Reduce Motion setting.
- `group-hover:` and `group-active:` follow the hovered and pressed states of the nearest `button` or element with an `onclick`, `onlongpress`, or `onpointerdown` handler around them.
- `focus:` and `focus-visible:` have no effect. SwiftUI draws the focus ring for you, so these classes are accepted without a warning and do nothing.
- Variants that depend on the document have no effect, and the build warns about each class that uses one. These include sibling and parent states such as `peer-checked:` and `has-[…]:`, `aria-*:` and `data-*:`, structural states such as `first:`, `last:`, `odd:`, and `not-last:`, form states such as `open:`, `invalid:`, and `required:`, pseudo-elements such as `placeholder:`, and selectors that style other elements, such as `*:` and `[&_svg]:`. A class only styles the element it's on, so a class like `[&_svg]:size-4` never resizes the element itself.

### Variant support

| Variants                                                                                                                                                                                                                           | In the app                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `dark:`                                                                                                                                                                                                                            | Applies in Dark Mode.                                                                      |
| `sm:` to `2xl:`, `max-*:`, `min-[…]:`, and `max-[…]:`                                                                                                                                                                              | Apply by window width.                                                                     |
| `@sm:`, `@max-*:`, `@[…]:`, and the other container variants                                                                                                                                                                       | Apply by container width.                                                                  |
| `hover:`, `group-hover:`, and named groups such as `group-hover/item:`                                                                                                                                                             | Apply while hovered.                                                                       |
| `active:` and `group-active:`                                                                                                                                                                                                      | Apply while pressed.                                                                       |
| `disabled:`, `enabled:`, and `not-disabled:`                                                                                                                                                                                       | Follow the disabled state.                                                                 |
| `motion-safe:` and `motion-reduce:`                                                                                                                                                                                                | Follow Reduce Motion.                                                                      |
| `contrast-more:`                                                                                                                                                                                                                   | Applies with Increase Contrast.                                                            |
| `contrast-less:`                                                                                                                                                                                                                   | Never applies.                                                                             |
| `portrait:` and `landscape:`                                                                                                                                                                                                       | Follow the window's shape.                                                                 |
| `ltr:` and `rtl:`                                                                                                                                                                                                                  | Follow the layout direction.                                                               |
| `ios:`, `android:`, `native:`, `tv:`, and `web:`                                                                                                                                                                                   | See [Platform variants](#platform-variants).                                               |
| `supports-*:`, `pointer-*:`, and `any-pointer-*:`                                                                                                                                                                                  | Always apply.                                                                              |
| `not-supports-*:`                                                                                                                                                                                                                  | Never applies.                                                                             |
| `focus:`, `focus-visible:`, `focus-within:`, `group-focus:`, and `in-focus:`                                                                                                                                                       | Have no effect, without a warning.                                                         |
| `not-hover:` and `not-active:`                                                                                                                                                                                                     | Have no effect, with a warning. The hovered and pressed states can only add to an element. |
| `first:`, `last:`, `only:`, `odd:`, `even:`, `empty:`, `nth-*:`, and the `*-of-type:` variants                                                                                                                                     | Have no effect, with a warning.                                                            |
| `checked:`, `indeterminate:`, `default:`, `required:`, `optional:`, `valid:`, `invalid:`, `user-valid:`, `user-invalid:`, `in-range:`, `out-of-range:`, `placeholder-shown:`, `autofill:`, `read-only:`, `visited:`, and `target:` | Have no effect, with a warning.                                                            |
| `aria-*:`, `data-*:`, `open:`, and `inert:`                                                                                                                                                                                        | Have no effect, with a warning.                                                            |
| `peer-*:`, `has-*:`, `in-*:`, other `group-*:` states, `*:`, `**:`, and selectors such as `[&_svg]:`                                                                                                                               | Have no effect, with a warning.                                                            |
| `before:`, `after:`, `placeholder:`, `file:`, `marker:`, `selection:`, `first-line:`, `first-letter:`, `backdrop:`, and `details-content:`                                                                                         | Have no effect, with a warning.                                                            |
| `print:`, `noscript:`, `forced-colors:`, `inverted-colors:`, and `starting:`                                                                                                                                                       | Have no effect, with a warning.                                                            |

### Hover and press states

Any class works inside `hover:` and `active:`, including shadows, rings, borders, and gradients. These combine with the element's own classes as they do in CSS, so `shadow-xs hover:shadow-lg active:shadow-inset-sm` shows the small shadow at rest, the large one while hovered, and your inset theme shadow while pressed.

`duration-*` and `ease-*` set how the states animate in and out, and so does the `transition` class, which uses Tailwind's default duration and easing. The easing can be `linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`, or a `cubic-bezier()` curve. A state's own `duration-*` or `ease-*`, such as `hover:duration-300`, applies to that state only.

Your own utilities can bundle states with `@apply`, so one class gives every button the same feedback:

```css
@utility lift {
  @apply transition hover:scale-105 hover:shadow-lg active:scale-95 active:brightness-90;
}
```

A web stylesheet often turns off `hover:` for touch screens with a custom variant that checks an attribute on the document, such as `@custom-variant hover (&:not(:where(html[data-pointer="coarse"] *)):hover);`. A native app has no document, so the attribute check never matches, and `hover:` follows the pointer as usual. The same stylesheet works on the web and in the app.

### Platform variants

Platform variants apply based on what the host reports, not on a fixed platform:

| Variant    | Applies when                                                 |
| ---------- | ------------------------------------------------------------ |
| `ios:`     | The host reports iOS.                                        |
| `android:` | The host reports Android.                                    |
| `native:`  | The app runs on a native host, on any platform.              |
| `tv:`      | The device idiom is TV.                                      |
| `web:`     | The app runs in a browser. It never applies in a native app. |

A host reports its own platform, so the same class strings work on every host. An Android host applies `android:` classes, and an iOS host applies `ios:` classes, without any change to your source.

### Contrast, orientation, and direction

- `contrast-more:` applies when Increase Contrast is on. `contrast-less:` never applies, because no host reports reduced contrast.
- `portrait:` and `landscape:` compare the window's height and width.
- `ltr:` and `rtl:` follow the layout direction.

These are standard Tailwind variants, so they behave the same in a browser.

## Margins

Margins sit outside an element, the way they do in CSS. They are applied outside the background, border, and shadow, so a shadow never pushes the element's neighbors away. Every `m-*`, `mx-*`, `my-*`, `mt-*`, `mr-*`, `mb-*`, `ml-*`, `ms-*`, and `me-*` class works, including negative values such as `-mt-2`.

`auto` margins take the free space along an axis:

- `mx-auto` centers the element horizontally.
- `ml-auto` pushes the element to the trailing edge, and `mr-auto` pushes it to the leading edge.
- `my-auto` and the other vertical forms work the same way, along the vertical axis.

Auto margins become flexible frames. In a horizontal stack, several flexible children share the free space, so the result matches CSS only when the element is the one that takes it. Use `spacer` when you need a precise split.

## CSS layout

A `div` lays out its children the way a browser does: without a display class, it uses block layout, where children stack from the top and each one fills the width of the `div`'s content box, and margins, padding, and borders take space as they do in CSS. `flex` and `inline-flex` switch it to flexbox, `grid` and `inline-grid` switch it to CSS grid, and `hidden` removes it, and the same properties work in the `style` attribute, such as `style="display: grid; grid-template-columns: 1fr 2fr"`.

A `div` supports these classes and their CSS properties:

- Flexbox: `flex-row`, `flex-col`, and their reverse forms, `flex-wrap`, `grow`, `shrink`, `basis-*`, `order-*`, `gap-*`, and every `justify-*`, `items-*`, `content-*`, and `self-*` value, including `items-baseline`.
- Grid: `grid-cols-*` and `grid-rows-*` with fixed, `fr`, percentage, `min-content`, `max-content`, `minmax()`, `fit-content()`, and `repeat()` tracks, including `repeat(auto-fill, …)` and `repeat(auto-fit, …)`; `auto-rows-*` and `auto-cols-*`; `grid-flow-*`, including `dense`; and placement with `col-span-*`, `col-span-full`, `col-start-*`, `row-span-*`, and negative line numbers.
- Sizing: `w-*`, `h-*`, `size-*`, `min-w-*`, `max-w-*`, `min-h-*`, and `max-h-*` with lengths, percentages, `w-min`, `w-max`, and `w-fit`; `aspect-*`; and `box-border` and `box-content`.
- Positioning: `relative` and `absolute` with `top-*`, `start-*`, `inset-*`, and the other offsets.

Children that aren't boxes, such as `p`, images, and buttons, keep their native rendering. The layout measures them through SwiftUI, which means text wraps at the width that its block, flex, or grid container gives it, and the container grows to fit the wrapped lines. As in CSS, text and block-level elements fill the width of a block container, and inline elements such as `span`, `button`, `img`, and `input` are only as wide as their content.

Text in a block `div` flows the way it does in a browser: a run of text and inline tags such as `span`, `strong`, `em`, `a`, and `code` wraps as one paragraph, with the tags sharing lines with the text around them. In a `flex` or `grid` box, adjacent text forms one item, and each inline tag becomes its own item, the same as in CSS.

In a right-to-left layout, a `div` mirrors the way a browser does, with `start` and `end` classes, flex items, and grid columns all following the layout direction. Classes that name a left or right side, such as `pl-4` and `left-2`, count as the start or end side too, so, unlike in a browser, they flip in a right-to-left layout.

A `vstack` or `hstack` with a `flex` or `grid` class lays out the same way as a `div`. Without those classes, a stack keeps the SwiftUI behavior that the rest of this section describes.

When a native stack gives the same frames as CSS, the build compiles a `div` into a `vstack` or `hstack` with explicit spacing. A static `flex flex-col gap-4` whose children are all `div` elements is one such case, where the markup doesn't change and the source maps point back to the `div`.

A few CSS features work differently:

- An inline element that the host draws as a view, such as a `button`, an `img`, an `input`, or a `span` with layout classes like `px-2` or `w-8`, ends the run of text and sits on its own line, because SwiftUI can't wrap views inside a line of text.
- Absolutely positioned children are drawn in source order, so a later sibling can cover them, whereas in CSS, positioned elements are drawn above the others.

### Stacks without CSS layout

`flex-1` and `grow` make any child of a stack take the space left over along the stack's direction, as in CSS: a `p` with `flex-1` in an `hstack` grows wider, and one in a `vstack` grows taller, with its content at the start. `shrink-0` keeps a child at its ideal size along that direction, which means a long label doesn't wrap or truncate to make room for its siblings; a child can also set the `grow` and `shrink` attributes directly.

The keywords `table-fixed`, `table-auto`, and `border-collapse` are accepted and have no effect.

Alignment follows these rules:

- `items-*` and `justify-items-{start,center,end}` set the horizontal alignment of children in a `vstack`.
- `justify-{start,center,end}` aligns a stack's content along its main axis, inside the space the stack is given, and it has no effect in a stack that takes no more space than its content.
- `justify-between`, `justify-around`, `justify-evenly`, and `content-*` take effect only in CSS layout, so add `flex` to the stack or use a `div`.

## Borders

`border`, `border-t`, `border-b`, `border-l`, `border-r`, `border-x`, `border-y`, `border-s`, and `border-e` set the width of the edges they name, and `border-{color}` colors whichever edges are set. Like padding, a border takes space: the content sits inside it. The stroke is drawn in that band, so a row with `border-t py-1.5` is 1 point of border, 6 points of padding, the content, and 6 points of padding tall.

All-edge `border` follows the same model. A class-sized element keeps its size with the border inside it, as CSS does with Tailwind's `border-box` sizing: `w-40 border-2` is 160 points wide, including the 2-point border on each side. An element sized with attributes, such as `width={160}`, keeps SwiftUI's sizing, so its border is added outside the width, unless you set `boxsizing="border-box"`.

`overflow-hidden` and `overflow-clip` set `clipped`, which cuts the content off at the element's frame, and `overflow-visible` turns it off. With a `rounded-*` class, the content is clipped to the rounded corners too.

`ring-*` draws a ring outside the element's bounds, in the color that `ring-{color}` sets. Like a CSS ring, it takes no space, so the element and its neighbors don't move.

`shadow-*`, `inset-shadow-*`, and `inset-ring-*` set `boxshadow` with every layer of the theme's shadow, including its spread, so `shadow-md` draws both of its layers. Their color and opacity classes work too, such as `shadow-red-500/50`, `inset-shadow-red-500`, and `shadow-lg/20`. `drop-shadow-*` sets `shadow`, which follows the element's content, as a CSS `drop-shadow()` filter does.

## Filters

`grayscale-*`, `saturate-*`, `contrast-*`, `brightness-*`, `hue-rotate-*`, and `blur-*` set the `grayscale`, `saturation`, `contrast`, `brightness`, `huerotation`, and `blur` modifiers. `invert` sets `colorinvert`. SwiftUI can only invert colors fully, so `invert` and `invert-0` work, and a partial value such as `invert-50` produces a warning, as `sepia` does.

`backdrop-blur-*` sets `background` to the system material with the closest blur: `backdrop-blur-xs` becomes `ultraThinMaterial`, `sm` becomes `thinMaterial`, `md` and `lg` become `regularMaterial`, `xl` becomes `thickMaterial`, and `2xl` and larger become `ultraThickMaterial`. A material already tints what's behind it, so it replaces a `bg-*` color on the same element, and `bg-white/30 backdrop-blur-md` draws `regularMaterial`. Other backdrop filters, such as `backdrop-grayscale`, produce a warning.

## Container queries

Container queries apply a class based on the width of an enclosing box rather than the window. A `div`, or a sectioning element such as `section` or `article`, becomes a container when you add `@container`, or `@container/name` when you want to name it:

```svelte
<div class="@container">
  <div class="flex flex-col gap-2 @sm:flex-row">
    <button>Save the draft</button>
    <button>Publish it now</button>
  </div>
</div>
```

`@sm:`, `@max-xs:`, `@[300px]:`, `@md/name:`, and the other container variants compare the content width of the nearest container, or of the nearest container with that name, so the container's padding and border don't count. The root view is the outermost unnamed container, so a `@sm:` class outside any container compares the window's width. Only a `div` or a sectioning element can be a container; on other elements, `@container` has no effect (development builds warn about it).

Layout classes, such as `flex-row`, `grid-cols-2`, `w-40`, and `p-4`, switch in the same layout pass that measures the container. An element that `hidden` removed comes back once the layout settles at the new width. Other classes, such as colors and text sizes, switch once the app's JavaScript gets the new width.

You can show one of two layouts by giving the first `hidden @sm:flex` and the second `@sm:hidden`. Changing a class keeps the element and its children, which means a layout that flips from a column into a row moves the same children.

As in CSS, a container's width doesn't depend on what's inside it, so the classes inside can't change the width they're compared against. In a flex row, a container without a width or `grow` is only as wide as its padding.

The theme's default sizes are Tailwind's container sizes, running from `@3xs` at 256 points to `@7xl` at 1280, with `@sm` at 384 and `@md` at 448. A shared stylesheet can redefine the variants `sm` through `2xl` as container queries, using `@custom-variant`:

```css
@custom-variant md (@container (width >= 48rem));
```

Once you do that, `md:` compares the nearest container, not the window, while plain `md:` without the redefinition still compares the window width.

## Text

- `text-balance` (`text-wrap: balance`) makes the lines of a text element come out an even width. It keeps the same number of lines the text would have at the available width, and it uses the narrowest width that keeps that count.
- `text-pretty` has no effect. It is accepted without a warning, and text wraps as it does without it.
- `text-wrap` and `text-nowrap` follow the same rules as the other text classes, and `text-balance` works on text with spans.
- `uppercase`, `lowercase`, `capitalize`, and `normal-case` set `textcase`, which the elements inside inherit, as `text-transform` is inherited in CSS.
- `leading-[normal]` removes the line height that another class sets, such as the one that comes with `text-sm`, so the text keeps the font's own line height.
- `max-w-full`, `max-w-none`, `max-h-full`, and `max-h-none` set no maximum, as in CSS, where a maximum of 100% never makes an element grow. They also remove a maximum that an earlier class set.

## Safe areas

In SwiftUI, content already sits inside the safe area. An element reaches the edges of the screen only if it sets `ignoressafearea`, so safe-area utilities matter most on those elements:

```svelte
<vstack ignoressafearea class="pt-safe pb-safe-or-4">
  <p>Clear of the notch and the home indicator</p>
</vstack>
```

These utilities read the insets that the host reports, and they update when the insets change:

- `p-safe`, `px-safe`, `py-safe`, `pt-safe`, `pr-safe`, `pb-safe`, `pl-safe`, `ps-safe`, and `pe-safe` add the inset as padding.
- `m-safe` and the other margin forms add the inset as a margin, like any margin.
- `pb-safe-offset-4` adds the inset to a spacing value. `pb-safe-or-4` uses the larger of the inset and the spacing value. Arbitrary values work too, such as `pb-safe-or-[2px]`. The offset and "or" forms exist for `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl`, `m`, `mx`, `my`, `mt`, `mr`, `mb`, and `ml`.
- `h-screen-safe`, `min-h-screen-safe`, and `max-h-screen-safe` fill the safe area. SwiftUI fills the available space, so the height is not an exact measurement.
- `inset-safe` and the `top-safe`, `right-safe`, `bottom-safe`, and `left-safe` forms position an element with absolute offsets. SwiftUI doesn't have absolute positioning, so these produce a build warning.

## Native utilities

- `corner-squircle` uses continuous corners, which is already the default for `rounded-*`. `corner-rounded` uses circular corners.
- `tint-{color}` sets the tint that controls use. It also tints images that use the template rendering mode.
- `color-{color}` sets the text color, the same as `text-{color}`.
- `elevation-*` and `ripple-*` apply on Android only. On iOS they are accepted and do nothing, with no warning. An Android host reads them from the same table.

## Lengths and CSS functions

Lengths can use `calc()`, `min()`, `max()`, `clamp()`, and `round()`, with `+`, `-`, `*`, and `/`. A length that depends only on constants is computed at build time, so it costs nothing at runtime.

A length can also depend on the device, and the host measures it when the view appears and whenever it changes:

- `fontScale()` is the Dynamic Type scale, which is 1 at the default text size. On iOS it is the factor by which Dynamic Type scales the default 17-point body size, so `calc(17px * fontScale())` gives the same result as `UIFontMetrics` does at 17 points.
- `pixelRatio()` is the display scale of the device.
- `hairlineWidth()` is the thinnest line the display can draw. It equals 1 divided by the pixel ratio.
- `roundToNearestPixel(n)` rounds a length to the nearest device pixel.
- `env(safe-area-inset-top)`, and the other three edges, are the safe-area insets.
- `vw`, `vh`, `dvw`, `dvh`, `svw`, `svh`, `lvw`, and `lvh` are fractions of the viewport size that the host reports. The small, large, and dynamic forms are the same, because the host reports one size.

Use these in any length class, such as `p-[calc(env(safe-area-inset-top)+4px)]`, `w-[50vw]`, or `rounded-[roundToNearestPixel(10px)]`. They also work in `@theme` values through `var()`. A theme can scale its type with Dynamic Type:

```css
@theme {
  --text-sm: calc(0.875rem * clamp(0.8, fontScale(), 2));
  --text-sm--line-height: calc(1.25 / 0.875);
}
```

With that theme, `text-sm` grows with Dynamic Type, and its line height grows with its font size, because the line-height ratio applies to the scaled size.

Use the same functions in your own CSS, in a `@utility` or `@theme` value:

```css
@utility hairline {
  border-width: hairlineWidth();
  border-style: solid;
}
```

- `platformColor(name)` uses a system color, such as `label`, `secondaryLabel`, `systemBackground`, `separator`, or `systemGray` through `systemGray6`. An unknown name produces a build warning.

## Fonts

A `font-*` family must be a generic family or a name you map in the `fonts` option. Key the option by the first family name in the font stack, and set its value to the PostScript name of the font. For a theme font such as `--font-brand: "Avenir", sans-serif;`, the key is `Avenir`.

```ts
tailwind({
  css: "src/app.css",
  sources: ["src"],
  fonts: { Avenir: "Avenir-Medium" },
});
```

## Design tokens

To use your `@theme` values in TypeScript and in Swift, give `tailwind()` the files to write:

```ts
tailwind({
  css: "src/app.css",
  sources: ["src"],
  tokens: { ts: "src/theme.ts", swift: "ios/MyApp/Theme.swift" },
});
```

The plugin writes the variables from your `@theme` blocks to both files whenever it builds the class table in `vite dev`, `vite build`, and `sveltenative sync`. Tailwind's default theme is left out. Commit both files, so the app builds without running Vite first.

```svelte
<script lang="ts">
  import { theme } from "./theme.ts";
</script>

<p color={theme.colorPrimary}>Saved</p>
```

```swift
Text("Saved").foregroundStyle(Theme.colorPrimary)
```

Each name is the variable's name in camel case, so `--color-primary` becomes `colorPrimary` and `--text-title--line-height` becomes `textTitleLineHeight`. The Swift enum takes its name from the file.

| Variables                                                                                   | TypeScript                                                            | Swift                            |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------- |
| `--color-*`                                                                                 | A hex string, or `light-dark(…)` when dark mode changes the color     | `Color`, which follows dark mode |
| `--spacing`, `--radius-*`, `--text-*`, `--leading-*`, `--breakpoint-*`, and `--container-*` | Points                                                                | `CGFloat`                        |
| `--font-*`                                                                                  | The PostScript name from the `fonts` option, or else the first family | `String`                         |
| `--font-weight-*`                                                                           | The number                                                            | `Font.Weight`                    |

Colors resolve `var()`, `light-dark()`, and the `.dark` and `prefers-color-scheme: dark` overrides, so a shadcn-style `@theme inline { --color-primary: var(--primary); }` works. The plugin skips variables in other namespaces, lengths in `em`, `%`, or viewport units, and generic font families.

## Unsupported utilities

Utilities without a native equivalent produce a build warning. Some are accepted on purpose: `focus:` and `focus-visible:` classes do nothing, and `text-pretty` does nothing. When you accept losing an effect, such as `decoration-2` or `underline-offset-2`, list the class in the `ignore` option so the build stops warning about it:

```ts
tailwind({
  css: "src/app.css",
  sources: ["src"],
  ignore: ["decoration-2", "underline-offset-*", "@max-xs:overflow-x-auto"],
});
```

Each entry is an exact class name, or a pattern with `*` standing for any run of characters. An ignored class does nothing at runtime, and it isn't reported as unknown.

These CSS properties have no native equivalent, and the build accepts them, so class strings shared with a web build raise no warning: `accent-color`, `animation-timing-function`, `appearance`, `box-sizing`, `caret-color`, `color-scheme`, `contain`, `content-visibility`, `cursor`, `font-feature-settings`, `font-smoothing`, `font-variation-settings`, `forced-color-adjust`, `hyphens`, `isolation`, `outline`, `outline-color`, `outline-offset`, `outline-style`, `outline-width`, `overflow-wrap`, `overscroll-behavior`, `resize`, `scroll-behavior`, `scrollbar-width`, `tab-size`, `text-rendering`, `text-size-adjust`, `touch-action`, `transform-origin`, `transition-behavior`, `transition-property`, `will-change`, and `word-break`. Properties with a `-webkit-` or `-moz-` prefix are accepted the same way.

## Units and colors

`rem` equals 16 points. `em` follows the text size that a `text-*` class on the same element sets, so `text-4xl tracking-tight` tightens by 0.9 points, and it equals 16 points when the element has no such class. Colors can be hex, `rgb`, `oklch`, `oklab`, or `color-mix` values, so Tailwind's default palette works as written.

Theme variables resolve at build time. A variable set on `:root` applies in light mode; one set on `.dark`, `:root.dark`, or `html.dark`, or on `:root` inside `@media (prefers-color-scheme: dark)`, applies in Dark Mode. So when a theme overrides `--primary` under `.dark`, as shadcn/ui themes do, `bg-primary` switches with the color scheme.

## shadcn/ui

You can copy the class strings of shadcn/ui and shadcn-svelte components onto native elements, along with the theme's `:root` and `.dark` variables and its `@theme inline` block. The Button, Card, and Input classes keep their sizes, padding, radius, text styles, colors, borders, and shadows in both color schemes, and `hover:` colors animate with the `transition-*` timing.

Some classes have no native equivalent, and the build warns about them:

- `aria-invalid:` classes. Style an invalid field with a `{#if}` or a class you add yourself.
- Classes that style other elements, such as `[&_svg]:size-4` and `has-[>svg]:px-3`.
- `selection:`, `file:`, and `placeholder:` classes. Set `placeholdercolor` on an `input` instead.

`focus-visible:` classes and `outline-*` do nothing, without a warning.

shadcn's base layer colors every border with `* { border-color: var(--border) }`. The build reads a `*` rule's `border-color` in both color schemes, so a `border` class without a color of its own draws in the theme's border color, and a color class such as `border-input` still wins. Without such a rule, a border without a color draws in the system separator color.

## daisyUI and Skeleton

Add daisyUI with `@plugin "daisyui";`, or Skeleton with `@import "@skeletonlabs/skeleton";` and a theme such as `@import "@skeletonlabs/skeleton/themes/cerberus";`, after `@import "tailwindcss";`. Their button, card, and input classes keep their sizes, padding, radius, text styles, colors, and borders in both color schemes:

```svelte
<button class="btn btn-primary">Save</button>
<vstack class="card bg-base-100 shadow-sm">
  <vstack class="card-body">
    <p class="card-title">Card title</p>
  </vstack>
</vstack>
<input class="input" placeholder="Name" />
```

daisyUI's modifier classes, such as `btn-primary`, `btn-sm`, and `btn-outline`, set CSS variables that `button` reads. The build applies the variables of every class on an element, so `btn btn-outline btn-secondary` draws an outlined button in the secondary color. When you add more than one modifier with conditions, as in `cn()`, write each combination as one string.

Skeleton's themes set their variables on `[data-theme="cerberus"]`. When the stylesheet has one such theme, the build applies it like `:root`. `light-dark()` colors take their first value in light mode and their second in Dark Mode.

The build warns about the parts that have no native equivalent: `:disabled` and `[disabled]` styles, `::before` and `::after`, the styles that daisyUI's `card-body` and Skeleton's `button` give their children, and `text-shadow`.

## Performance

Class names are compiled at build time, so the device doesn't parse CSS. Elements with conditional classes are recomputed when the environment changes. Those classes include `dark:`, width variants, container variants, orientation variants, safe-area utilities, or device lengths. Other elements don't re-resolve their classes.

A container resize re-resolves only the elements inside that container.
