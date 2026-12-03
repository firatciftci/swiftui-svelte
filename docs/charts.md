# Charts

`@sveltenative/swiftui-charts` draws charts with Apple's Swift Charts. It ships apart from the core library, so apps that don't chart don't carry it. It has two parts at the same version as `@sveltenative/swiftui`: the `SvelteNativeCharts` Swift product, which draws the charts, and the `@sveltenative/swiftui-charts` npm package, which types them.

## Setup

In Xcode, select the app target, and under **Frameworks, Libraries, and Embedded Content**, add `SvelteNativeCharts` from the SvelteNative package. Then pass its components to `SvelteView`, along with any components of your own:

```swift
import SvelteNative
import SvelteNativeCharts

SvelteView(source: .bundle(bundleURL), components: SvelteCharts.components)
```

Install the npm package, and import it once, such as in `src/main.ts`, so that TypeScript and `svelte-check` know the chart elements:

```sh
npm install @sveltenative/swiftui-charts
```

```ts
import "@sveltenative/swiftui-charts";
```

## Drawing a chart

A `chart` draws the marks inside it. Each mark is one data point: `barmark`, `linemark`, `pointmark`, and `areamark` take an `x` and a `y`, and `rulemark` takes an `x` for a vertical line or a `y` for a horizontal one. A `sectormark` draws a slice of a pie instead, as [Pies and donuts](#pies-and-donuts) shows. Draw a mark for each item with `{#each}`, and the chart redraws when the data changes:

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

## Pies and donuts

A `sectormark` takes an `angle` instead of an `x` and a `y`. Each sector's share of the pie is its angle divided by the total of all the angles, so you can pass the amounts as they are. Give each sector a `series` for its color and legend entry. `innerradius` cuts a hole in the middle to make a donut, as a fraction of the pie's radius, and `angularinset` leaves a gap between the sectors:

```svelte
<script lang="ts">
  const spending = [
    { name: "Rent", amount: 1200 },
    { name: "Food", amount: 450 },
    { name: "Travel", amount: 180 },
  ];
</script>

<chart height={220}>
  {#each spending as item (item.name)}
    <sectormark
      angle={item.amount}
      series={item.name}
      innerradius={0.6}
      angularinset={1.5}
    />
  {/each}
</chart>
```

A pie has no axes. A chart that starts with sector marks skips any later mark that takes an `x` or a `y`. A chart that starts with those marks skips any later sector mark. Both cases warn in development.

## Selection

`xselection` on a `chart` is the x value under the person's finger while they touch and hold the chart, and it goes back to `null` when they lift their finger. `bind:xselection` keeps it in your state, so the chart can mark the spot as the finger moves:

```svelte
<script lang="ts">
  let month = $state<string | null>(null);
</script>

<chart height={220} bind:xselection={month}>
  {#each sales as sale (sale.month)}
    <barmark x={sale.month} y={sale.north} />
  {/each}
  {#if month != null}
    <rulemark x={month} color="gray" />
  {/if}
</chart>
```

On a category axis, the value is the category under the finger. On a numeric or date axis, it's the exact spot, which usually falls between your data points, so look up the nearest point yourself. A date arrives as an ISO 8601 string, and `new Date(value)` turns it back into a `Date`. To keep the last selection after the finger lifts, handle `onxselectionchange` and skip `null`:

```svelte
<chart
  onxselectionchange={({ detail: value }) => {
    if (value != null) picked = nearest(value);
  }}
>
  {#each days as day (day.date)}
    <linemark x={day.date} y={day.steps} />
  {/each}
</chart>
```

On a pie, `sectorselection` and `bind:sectorselection` hold the `series` of the sector under the finger, and `onsectorselectionchange` reports it. A chart turns selection on only when you bind it or handle its event. Without either, the chart doesn't take the touch-and-hold gesture.
