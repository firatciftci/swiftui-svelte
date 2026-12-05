<script lang="ts">
  import type { MapRegion } from "@sveltenative/maps";

  const places = [
    { name: "Istanbul", latitude: 41.0082, longitude: 28.9784 },
    { name: "Ankara", latitude: 39.9334, longitude: 32.8597 },
    { name: "İzmir", latitude: 38.4237, longitude: 27.1428 },
  ];
  let latitude = $state(41.0082);
  let longitude = $state(28.9784);
  let changes = $state(0);
  let mapstyle: "standard" | "imagery" | "hybrid" = $state("standard");

  function follow(region: MapRegion) {
    changes += 1;
    latitude = region.latitude;
    longitude = region.longitude;
  }
</script>

<div class="flex flex-col items-start gap-3 w-full p-4">
  <mapview
    class="self-stretch"
    testid="catalog-map"
    {latitude}
    {longitude}
    span={0.2}
    {mapstyle}
    height={320}
    radius={12}
    onregionchange={({ detail }) => follow(detail)}
  >
    {#each places as place (place.name)}
      <mapmarker
        title={place.name}
        latitude={place.latitude}
        longitude={place.longitude}
        symbol="building.columns"
      />
    {/each}
  </mapview>
  <p testid="map-changes" font="caption" color="secondary">
    Region changes: {changes}
  </p>
  <label class="w-full">
    Style
    <select
      variant="segmented"
      value={mapstyle}
      onchange={(event) => {
        const { value } = event.currentTarget;
        if (value === "standard" || value === "imagery" || value === "hybrid")
          mapstyle = value;
      }}
    >
      <option value="standard">Standard</option>
      <option value="imagery">Imagery</option>
      <option value="hybrid">Hybrid</option>
    </select>
  </label>
  <div class="flex items-center gap-2 w-fit">
    {#each places as place (place.name)}
      <button
        variant="bordered"
        onclick={() => {
          latitude = place.latitude;
          longitude = place.longitude;
        }}>{place.name}</button
      >
    {/each}
  </div>
</div>
