# Charts

`@swiftui-svelte/charts` draws charts with Apple's Swift Charts. It ships apart from the core library, so apps that don't chart don't carry it. It has two parts at the same version as swiftui-svelte: the `SvelteSwiftUICharts` Swift product, which draws the charts, and the `@swiftui-svelte/charts` npm package, which types them.

## Setup

In Xcode, select the app target, and under **Frameworks, Libraries, and Embedded Content**, add `SvelteSwiftUICharts` from the swiftui-svelte package. Then pass its components to `SvelteView`, along with any components of your own:

```swift
import SvelteSwiftUI
import SvelteSwiftUICharts

SvelteView(source: bundle, components: SvelteCharts.components)
```

Install the npm package, and import it once, such as in `src/main.ts`, so that TypeScript and `svelte-check` know the chart elements:

```sh
npm install @swiftui-svelte/charts
```

```ts
import "@swiftui-svelte/charts";
```

## Drawing a chart

A `chart` draws the marks inside it. Each mark is one data point: `barmark`, `linemark`, `pointmark`, and `areamark` take an `x` and a `y`, and `rulemark` takes an `x` for a vertical line or a `y` for a horizontal one. Draw a mark for each item with `{#each}`, and the chart redraws when the data changes:

```svelte
<script lang="ts">
  let sales = $state([
    { month: "Jan", north: 32, south: 20 },
    { month: "Feb", north: 45, south: 28 },
    { month: "Mar", north: 38, south: 35 },
  ]);
</script>

<chart
  height={220}
  legend="bottom"
  ylabel="Sales"
  colors={{ North: "blue", South: "orange" }}
>
  {#each sales as sale (sale.month)}
    <barmark x={sale.month} y={sale.north} series="North" />
    <barmark x={sale.month} y={sale.south} series="South" />
  {/each}
  <rulemark y={50} color="red" label="Target" />
</chart>
```

A value on an axis is a number, a string, or a date. Numbers go on a numeric axis, and strings are categories, such as months or names. A `Date`, or an ISO 8601 string such as `2026-03-01`, goes on a date axis. Every mark in a chart needs the same kind of value on each axis, so the chart skips a mark whose value is of a different kind than the marks before it, and warns in development.

`series` groups marks: the marks of a series share a color and a legend entry, bars in the same spot stack, and the points of a line connect. `colors` on the `chart` picks the color of each series, and a series without one gets a color from the default palette. A mark without a series takes its own `color`.

The `chart` also takes `legend` to place or hide the legend. `xaxis` and `yaxis` hide an axis when they're `false`, `xlabel` and `ylabel` give the axes titles, and `xdomain` and `ydomain` fix the range of a numeric axis. It takes the usual modifiers too, such as `height` and `padding`. Each mark has its own options, such as `stacking` and `radius` on bars, `interpolation` and `symbol` on lines, and `size` on points. The [type declarations](../packages/charts/index.d.ts) list them all.

Swift Charts makes each chart accessible on its own: VoiceOver reads the marks, and Audio Graphs play the data. Outside a `chart`, a mark draws nothing and warns in development.
