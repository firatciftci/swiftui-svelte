# Migrating to 1.0

1.0 renames some attributes, events, and types so that every element follows the same naming rules, which [How attributes are named](elements.md#how-attributes-are-named) describes. It also removes a few values that had a second spelling for the same thing. In debug builds, swiftui-svelte prints a warning that names the new spelling when your app uses an old one, and `svelte-check` reports each old name as a type error.

## Renamed attributes and events

| Element                                                   | 0.x                                                                                                           | 1.0                                                                |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `sheet`, `fullscreencover`, `alert`, `confirmationdialog` | `ondismiss={() => …}`                                                                                         | `onpresentedchange={(presented) => …}`, called with `false`        |
| `tabview`                                                 | `onchange`                                                                                                    | `onselectionchange`                                                |
| `disclosuregroup`                                         | `ontoggle`                                                                                                    | `onexpandedchange`                                                 |
| `searchable`                                              | `selectedscope`, `bind:selectedscope`                                                                         | `scope`, `bind:scope`                                              |
| `labelview`                                               | `image`                                                                                                       | `name`                                                             |
| `pathshape`                                               | `viewbox`                                                                                                     | `viewBox`                                                          |
| Any element                                               | `clipshape` and `contentshape` with `{ d, viewbox }`                                                          | `{ d, viewBox }`                                                   |
| Any element                                               | `clipshape` and `contentshape` corner keys `topleading`, `toptrailing`, `bottomleading`, and `bottomtrailing` | `topLeading`, `topTrailing`, `bottomLeading`, and `bottomTrailing` |
| `txt`                                                     | `kerning`                                                                                                     | `tracking`                                                         |

## Removed values

- `contentmode` is gone. `aspectratio` now always fits the element inside its space, which is what `contentmode="fit"` did. To fill the space instead, put the element in a frame and clip it, or use an `imageview` or `asyncimage` with `fit="fill"`.
- The `smooth` animation curve is gone. Use `spring`, which SwiftUI's `smooth` curve was a variant of.
- `transition`, `in`, and `out` take one part or an array of parts. Write `transition={["scale", "opacity"]}` instead of `transition="scale opacity"`, `{ move: "top" }` instead of `move-top`, `{ push: "leading" }` instead of `push-leading`, and `opacity` instead of `fade`. A string with spaces, `+`, or commas is no longer split into parts.
- A grid's `columns` or `rows` array no longer takes a bare number for an item. Write `{ fixed: 80 }` for a fixed column.
- `shadow` no longer takes a bare color. Write `{ color: "red" }`.
- `insetshadow` is gone. Use a `boxshadow` layer with `inset: true`, such as `boxshadow={{ inset: true, y: 2, blur: 6, color: "#00000026" }}`. You pick its color, so you can pick one that shows in dark mode.
- Tailwind's `shadow-*` classes set `boxshadow` instead of `shadow`. They now draw every layer with its spread, at the blur that CSS draws. Before, they kept only the most blurred layer and blurred it twice as much. To change a Tailwind shadow in `pressed` or `hovered`, set `boxshadow`, such as `pressed={{ boxshadow: false }}`.
- The object form of `sensoryfeedback` no longer takes `type: "impact"`. An object is always an impact, so drop the key.
- A radial gradient needs `endRadius`, because SwiftUI's radial gradients don't scale to their frame.
- In SVG, a CSS color name that's also a SwiftUI color name, such as `fill="red"`, now means the SwiftUI color, as it does on every other element. Write the hex value, such as `#ff0000`, to keep the CSS color.

## Widened values

- Any color takes a `.gradient` suffix, including hex colors such as `#3366ff.gradient`. Before, only named colors did.
- Every color takes the CSS named colors, such as `crimson`, `transparent`, and the `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, and `color()` functions. Before, CSS names worked only in SVG, and only `rgb()` and `hsl()` worked anywhere.
- A `colorpicker`'s `value` takes any color value. `onchange` and `bind:value` still give you a hex string.

## Renamed types

The payload types of gesture and scroll events now end in `Value`, like the payloads of other events:

| 0.x                | 1.0                |
| ------------------ | ------------------ |
| `DragEvent`        | `DragValue`        |
| `HoverEvent`       | `HoverValue`       |
| `MagnifyEvent`     | `MagnifyValue`     |
| `RotateEvent`      | `RotateValue`      |
| `ScrollPhaseEvent` | `ScrollPhaseValue` |

## Type checking

- Add `"svelteOptions": { "namespace": "swiftuiSvelte" }` to your `tsconfig.json`. With it, `svelte-check` uses swiftui-svelte's element types, so it reports HTML and SVG elements and attributes that the app doesn't draw, such as `<div>` or `<img srcset>`. It also lets the HTML elements that the app does draw take their attributes, such as `font` on a `p`, which `svelte-check` used to reject.
- To type a native component yourself, add it to `NativeElements` in `swiftui-svelte/elements`, not to `SvelteHTMLElements` in `svelte/elements`. The generated types in `.swiftui-svelte/types` already do.
