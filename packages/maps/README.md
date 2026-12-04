# @sveltenative/maps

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

This package provides the types for the elements, which the `SvelteNativeMaps` product of the SvelteNative Swift package draws; install both at the same version as `@sveltenative/core`.

On the web, the same elements draw with MapLibre GL JS when you install `maplibre-gl` and pass `maps({ style })` from `@sveltenative/maps/web` to `svelteNativeWeb({ components })`, where `style` is the URL of the MapLibre style that draws the map. The library ships no default provider, but we recommend OpenFreeMap's styles, which are free and need no API key or sign-up. Use `https://tiles.openfreemap.org/styles/liberty` for the standard look, with `positron` and `bright` as alternatives.

```ts
maps({ style: "https://tiles.openfreemap.org/styles/liberty" });
```

MapLibre shows the attribution that OpenFreeMap requires.
