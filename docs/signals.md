# Native signals

With an `ondrag` or `onscroll` handler, each frame of a gesture goes from Swift to JavaScript, which updates the state and sends the new attributes back to Swift. Native signals skip that trip: the `svelteNative()` Vite plugin compiles each attribute expression that reads a signal into a small program, and Swift runs it on the main thread in the same frame as the gesture, so the element follows the finger even while JavaScript is busy.

## A card that follows a drag

```svelte
<script lang="ts">
  import { clamp, drag } from "@sveltenative/swiftui/signals";

  let swipes = $state(0);

  const card = drag({
    release: "bouncy",
    onend(state) {
      if (Math.abs(state.translation.x) > 120) swipes += 1;
    },
  });
</script>

<zstack
  {@attach card}
  width={120}
  height={72}
  background="white"
  radius={12}
  offset={card.translation}
  rotation={card.translation.x / 12}
  opacity={1 - clamp(Math.abs(card.translation.x) / 300, 0, 0.6)}
>
  <txt>Swipes: {swipes}</txt>
</zstack>
```

`drag()` returns a signal that you attach to the element the user drags, and you read its fields in the attributes of that element or of any other element in the component. While the finger moves, Swift computes `offset`, `rotation`, and `opacity` on every frame. When the finger lifts, Swift animates the signal back to its resting values with the `release` curve, and JavaScript runs `onend` once with the final state.

## A header that follows the scroll

```svelte
<script lang="ts">
  import { interpolate, scroll } from "@sveltenative/swiftui/signals";

  const page = scroll();
  const height = $derived(interpolate(page.y, [0, 160], [180, 88]));
</script>

<zstack alignment="top">
  <scrollview {@attach page}>
    <!-- rows -->
  </scrollview>
  <vstack {height} maxwidth="infinity" background="blue.gradient">
    <txt opacity={interpolate(page.y, [0, 120], [1, 0])}>Title</txt>
  </vstack>
</zstack>
```

A `$derived` that reads a signal runs in Swift too, as long as everything that reads it can run there.

## Following the device

An attribute or a `$derived` that reads `env` runs in Swift too, in any component, even one without a signal, so it changes in the same frame as the device. Here is a sheet that rises with the keyboard as the keyboard animates in:

```svelte
<script lang="ts">
  import { env } from "@sveltenative/swiftui/env";

  const lift = $derived(-env.keyboardHeight / 2);
</script>

<vstack offset={{ x: 0, y: lift }}>
  <!-- the sheet -->
</vstack>
```

Swift reads these fields: `keyboardHeight`, `viewportWidth`, `viewportHeight`, `fontScale`, `pixelRatio`, `reduceMotion`, `layoutDirection`, `colorScheme`, and the four sides of `safeAreaInsets`. An expression that reads any other field, or that Swift can't run, stays in JavaScript, which updates it whenever that field changes. Reading `env` doesn't need a warning, because the environment changes rarely, not on every frame.

## Signals

| Signal          | Fields                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| `drag(options)` | `active`, and `translation`, `location`, `start`, `velocity`, and `predictedEnd`, each `{ x, y }` in points |
| `scroll()`      | `active`, `x`, `y`, `width`, `height`, `contentWidth`, and `contentHeight`, in points                       |
| `time`          | `seconds`                                                                                                   |

`drag()` takes these options:

- `distance`: how far in points the finger moves before the drag starts, with a default of 10.
- `release`: the animation that brings the signal back to rest, with the same values as `withAnimation`; without it, the signal returns to rest right away, and Swift skips the animation when Reduce Motion is on.
- `onend`: a function that JavaScript calls with the final state when the finger lifts.

`scroll()` reads the scroll position of the `scrollview` it's attached to, and `time.seconds` is a clock that advances every frame while something reads it, so you can drive an animation from it without a timer.

## What runs in Swift

An attribute expression or a `$derived` runs in Swift when it's built from:

- signal fields, numbers, strings, booleans, `null`, and arrays and objects of them;
- `+`, `-`, `*`, `/`, `%`, `**`, comparisons, `===`, `!==`, `&&`, `||`, `??`, `!`, and the conditional operator;
- the `Math` constants and `Math.abs`, `acos`, `acosh`, `asin`, `asinh`, `atan`, `atan2`, `atanh`, `cbrt`, `ceil`, `cos`, `cosh`, `exp`, `expm1`, `floor`, `hypot`, `log`, `log10`, `log1p`, `log2`, `max`, `min`, `pow`, `round`, `sign`, `sin`, `sinh`, `sqrt`, `tan`, `tanh`, and `trunc`;
- `clamp` and `interpolate` from `@sveltenative/swiftui/signals`;
- the `env` fields listed in [Following the device](#following-the-device); and
- any other value in the component, such as `$state` or a prop, which JavaScript sends to Swift whenever it changes; inside a branch of the conditional operator, `&&`, `||`, or `??`, that value has to be a plain name, because JavaScript computes every value up front and a branch might guard against an error, as `item && item.width` does.

Swift follows JavaScript's rules, so a string never turns into a number, and a join of text and a value with `+` stays in JavaScript, because each platform turns numbers into text differently.

## When a signal reaches JavaScript

Some reads need JavaScript: showing a signal as text, using it in `{#if}`, `{#each}`, `{#key}`, or `{#await}`, reading it in an `$effect` or in a function that the template calls, passing it to a component or to an attachment, or setting `class`, `style`, `disabled`, or another attribute that the bundle resolves itself, and any expression that uses anything else, such as a function call, can't run in Swift either. In all of these cases the signal still works, but Swift then sends its values to JavaScript on every frame, the way `ondrag` does, and the plugin warns you about the line:

```text
src/Card.svelte:24:9: This code reads card and shows it as text, which updates in JavaScript, so the drag sends its values to JavaScript on every frame.
```

Event handlers and `onend` can read a signal without making it live, because they run once and not on every frame.

The Catalog tab of the example app has a page called `signals`, which shows the card and the header with native signals and with event handlers. [Thread placement](decisions/thread-placement.md) has the measurements.
