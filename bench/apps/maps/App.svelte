<script lang="ts">
  const places = [
    {
      name: "Riverside Cafe",
      category: "Food",
      latitude: 37.7749,
      longitude: -122.4194,
      address: "100 Riverside Way",
    },
    {
      name: "Northgate Library",
      category: "Culture",
      latitude: 37.779,
      longitude: -122.415,
      address: "200 Northgate Road",
    },
    {
      name: "Harbor Bakery",
      category: "Food",
      latitude: 37.781,
      longitude: -122.408,
      address: "300 Harbor Street",
    },
    {
      name: "Old Mill Park",
      category: "Outdoors",
      latitude: 37.77,
      longitude: -122.43,
      address: "400 Mill Lane",
    },
    {
      name: "Summit Bookshop",
      category: "Shopping",
      latitude: 37.765,
      longitude: -122.425,
      address: "500 Summit Avenue",
    },
    {
      name: "Cedar Pharmacy",
      category: "Health",
      latitude: 37.772,
      longitude: -122.412,
      address: "600 Cedar Court",
    },
    {
      name: "Lantern Ramen",
      category: "Food",
      latitude: 37.776,
      longitude: -122.404,
      address: "700 Lantern Alley",
    },
    {
      name: "Pier Ten Gym",
      category: "Fitness",
      latitude: 37.8,
      longitude: -122.4,
      address: "800 Pier Road",
    },
    {
      name: "Quarry Lake",
      category: "Outdoors",
      latitude: 37.76,
      longitude: -122.44,
      address: "900 Quarry Drive",
    },
    {
      name: "Eastside Market",
      category: "Shopping",
      latitude: 37.768,
      longitude: -122.401,
      address: "1000 Eastside Boulevard",
    },
    {
      name: "Birch Museum",
      category: "Culture",
      latitude: 37.783,
      longitude: -122.427,
      address: "1100 Birch Street",
    },
    {
      name: "Station Bike Shop",
      category: "Shopping",
      latitude: 37.774,
      longitude: -122.433,
      address: "1200 Station Plaza",
    },
  ].map((place, index) => ({ ...place, index }));

  let query = $state("");
  let chosen = $state<number | null>(null);
  let path: Array<string | number> = $state([]);

  const shown = $derived(
    places.filter((place) =>
      place.name.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  const selected = $derived(chosen == null ? undefined : places[chosen]);
</script>

<sn-stack bind:path>
  <sn-screen title="Places" titledisplaymode="inline">
    <div
      style="display: flex; flex-direction: column; align-items: center; gap: 0px; width: 100%; height: 100%"
    >
      <mapview
        style="align-self: stretch"
        testid="maps.map"
        latitude={37.776}
        longitude={-122.42}
        span={0.06}
        height={220}
      >
        {#each shown as place (place.index)}
          <mapmarker
            title={place.name}
            latitude={place.latitude}
            longitude={place.longitude}
          />
        {/each}
      </mapview>
      {#if selected != null}
        <div
          style="display: flex; align-items: center; gap: 12px; align-self: stretch; padding: 16px"
        >
          <div
            style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: fit-content"
          >
            <strong testid="maps.card.name">{selected.name}</strong>
            <p testid="maps.card.category" color="secondary">
              {selected.category}
            </p>
          </div>
          <div style="flex: 1 1 0%"></div>
          <button testid="maps.card.open" onclick={() => (path = ["detail"])}>
            Details
          </button>
        </div>
      {/if}
      <input
        style="align-self: stretch"
        type="search"
        testid="maps.search"
        placeholder="Search places"
        autocorrect="off"
        padding={{ horizontal: 16, vertical: 8 }}
        bind:value={query}
      />
      <div style="flex: 1 1 0%; align-self: stretch; overflow-y: auto">
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 12px; width: fit-content; padding: 16px"
        >
          {#each shown as place (place.index)}
            <button
              testid="maps.place.{place.index}"
              aria-selected={place.index === chosen}
              onclick={() => (chosen = place.index)}
            >
              {place.name}
            </button>
          {/each}
        </div>
      </div>
    </div>
  </sn-screen>
  {#if path[0] === "detail" && selected != null}
    <sn-screen title={selected.name} titledisplaymode="inline" backbuttonhidden>
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content; padding: 16px"
      >
        <h1 testid="maps.detail.name">{selected.name}</h1>
        <p testid="maps.detail.address">{selected.address}</p>
        <button testid="maps.detail.close" onclick={() => (path = [])}>
          Close
        </button>
      </div>
    </sn-screen>
  {/if}
</sn-stack>
