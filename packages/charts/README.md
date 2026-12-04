# @sveltenative/charts

Swift Charts elements for [Svelte Native](https://github.com/sveltenative/sveltenative): `chart`, with `barmark`, `linemark`, `pointmark`, `areamark`, and `rulemark` inside it.

```svelte
<chart height={200}>
  {#each months as month (month.name)}
    <barmark x={month.name} y={month.sales} />
  {/each}
</chart>
```

This package provides the types for the elements, which the `SvelteNativeCharts` product of the SvelteNative Swift package draws; install both at the same version as `@sveltenative/core`.

On the web, the same elements draw as inline SVG when you pass `charts` from `@sveltenative/charts/web` to `svelteNativeWeb({ components: charts })`.
