# @swiftui-svelte/charts

Swift Charts elements for [swiftui-svelte](https://github.com/firatciftci/swiftui-svelte): `chart`, with `barmark`, `linemark`, `pointmark`, `areamark`, and `rulemark` inside it.

```svelte
<chart height={200}>
  {#each months as month (month.name)}
    <barmark x={month.name} y={month.sales} />
  {/each}
</chart>
```

This package provides types for the elements, and the `SvelteSwiftUICharts` product of the swiftui-svelte Swift package draws them. Install both at the same version as swiftui-svelte. [Charts](https://github.com/firatciftci/swiftui-svelte/blob/main/docs/charts.md) covers the setup and every option.
