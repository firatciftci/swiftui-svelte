# @sveltenative/swiftui-charts

Swift Charts elements for [Svelte Native](https://github.com/sveltenative/sveltenative): `chart`, with `barmark`, `linemark`, `pointmark`, `areamark`, and `rulemark` inside it.

```svelte
<chart height={200}>
  {#each months as month (month.name)}
    <barmark x={month.name} y={month.sales} />
  {/each}
</chart>
```

This package provides types for the elements, and the `SvelteNativeCharts` product of the SvelteNative Swift package draws them. Install both at the same version as `@sveltenative/swiftui`. [Charts](https://github.com/sveltenative/sveltenative/blob/main/docs/charts.md) covers the setup and every option.
