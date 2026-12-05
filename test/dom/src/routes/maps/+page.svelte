<script lang="ts">
  import type { MapRegion } from "@sveltenative/maps";
  import type { ShapeStyle } from "@sveltenative/core/elements";
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Maps";

  const places = [
    { name: "Istanbul", latitude: 41.0082, longitude: 28.9784 },
    { name: "Ankara", latitude: 39.9334, longitude: 32.8597 },
  ];
  const hostileTitle = '<img src="x" onerror="globalThis.pwned = true">Bad';
  const hostileTint =
    "red; background: url(https://evil.example/x)" as unknown as ShapeStyle;
  let latitude = $state(41.0082);
  let longitude = $state(28.9784);
  let span = $state(4);
  let changes = $state(0);

  function follow(region: MapRegion) {
    changes += 1;
    latitude = region.latitude;
    longitude = region.longitude;
  }
</script>

<div class="flex flex-col items-start gap-2">
  <mapview
    testid="map"
    {latitude}
    {longitude}
    {span}
    width={600}
    height={400}
    onregionchange={({ detail }) => follow(detail)}
  >
    {#each places as place (place.name)}
      <mapmarker
        title={place.name}
        latitude={place.latitude}
        longitude={place.longitude}
        tint="blue"
      />
    {/each}
    <mapmarker title="Nowhere" latitude={Number.NaN} longitude={10} />
    <mapmarker title="Beyond the pole" latitude={120} longitude={10} />
    <mapmarker
      title={hostileTitle}
      latitude={40.5}
      longitude={29.5}
      tint={hostileTint}
    />
  </mapview>
  <p testid="center">{latitude.toFixed(4)}, {longitude.toFixed(4)}</p>
  <p testid="changes">{changes}</p>
  <div class="flex items-center gap-2 w-fit">
    <button
      testid="to-ankara"
      onclick={() => {
        latitude = 39.9334;
        longitude = 32.8597;
      }}>Ankara</button
    >
    <button testid="zoom-in" onclick={() => (span = 1)}>Zoom in</button>
  </div>
  <mapview testid="framed" width={300} height={200}>
    {#each places as place (place.name)}
      <mapmarker
        title={place.name}
        latitude={place.latitude}
        longitude={place.longitude}
      />
    {/each}
  </mapview>
</div>
