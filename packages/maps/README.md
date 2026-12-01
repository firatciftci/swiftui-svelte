# @sveltenative/swiftui-maps

MapKit elements for [Svelte Native](https://github.com/sveltenative/sveltenative): `mapview`, with `mapmarker` inside it.

```svelte
<mapview latitude={41.0082} longitude={28.9784} span={0.2} height={300}>
  {#each places as place (place.name)}
    <mapmarker
      title={place.name}
      latitude={place.latitude}
      longitude={place.longitude}
    />
  {/each}
</mapview>
```

This package provides types for the elements, and the `SvelteNativeMaps` product of the SvelteNative Swift package draws them. Install both at the same version as `@sveltenative/swiftui`. [Maps](https://github.com/sveltenative/sveltenative/blob/main/docs/maps.md) covers the setup and every option.
