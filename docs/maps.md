# Maps

`@sveltenative/swiftui-maps` shows maps with Apple's MapKit. It ships apart from the core library, so apps without maps don't carry it. It has two parts at the same version as `@sveltenative/swiftui`: the `SvelteNativeMaps` Swift product, which draws the maps, and the `@sveltenative/swiftui-maps` npm package, which types them.

## Setup

In Xcode, select the app target, and under **Frameworks, Libraries, and Embedded Content**, add `SvelteNativeMaps` from the SvelteNative package. Then pass its components to `SvelteView`, along with any others:

```swift
import SvelteNative
import SvelteNativeMaps

SvelteView(source: .bundle(bundleURL), components: SvelteMaps.components)
```

Install the npm package, and import it once, such as in `src/main.ts`, so that TypeScript and `svelte-check` know the map elements:

```sh
npm install @sveltenative/swiftui-maps
```

```ts
import "@sveltenative/swiftui-maps";
```

## Showing a map

A `mapview` shows the region around `latitude` and `longitude`, `span` degrees across, which is 0.1 unless you set it. Each `mapmarker` inside it puts a balloon on the map, with a `title` under it, an SF Symbol from `symbol` in it, and a `tint`. A `mapview` takes modifiers like any element, so give it a `height`:

```svelte
<mapview latitude={41.0082} longitude={28.9784} span={0.2} height={300}>
  {#each places as place (place.name)}
    <mapmarker
      title={place.name}
      latitude={place.latitude}
      longitude={place.longitude}
      symbol="building.columns"
    />
  {/each}
</mapview>
```

Without `latitude` and `longitude`, the map frames its markers. `mapstyle` is `standard`, `imagery` for satellite imagery, or `hybrid` for roads and labels over the imagery. A `mapview` shows only `mapmarker` elements, and Debug builds warn about any other child, and about a `mapmarker` outside a `mapview`.

## Following the map

`onregionchange` fires when the person stops moving the map, and after the map moves because you changed its attributes. It receives the region the map shows, with its center in `latitude` and `longitude`, and its size in `latitudeDelta` and `longitudeDelta`. To keep the map's position in your state, set the attributes from it:

```svelte
<script lang="ts">
  import type { MapRegion } from "@sveltenative/swiftui-maps";

  let latitude = $state(41.0082);
  let longitude = $state(28.9784);
  let span = $state(0.2);

  function follow({ detail: region }: CustomEvent<MapRegion>) {
    latitude = region.latitude;
    longitude = region.longitude;
    span = region.latitudeDelta;
  }
</script>

<mapview {latitude} {longitude} {span} onregionchange={follow} height={300} />
```

Setting the attributes to the region the map reported doesn't move the map again, so each gesture reports one region. If you keep only the center and leave `span` as it was, the map keeps the zoom the person chose.
