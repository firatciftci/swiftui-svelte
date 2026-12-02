<script lang="ts">
  const places = [
    ["Riverside Cafe", "Food", 37.7749, -122.4194, "100 Riverside Way"],
    ["Northgate Library", "Culture", 37.779, -122.415, "200 Northgate Road"],
    ["Harbor Bakery", "Food", 37.781, -122.408, "300 Harbor Street"],
    ["Old Mill Park", "Outdoors", 37.77, -122.43, "400 Mill Lane"],
    ["Summit Bookshop", "Shopping", 37.765, -122.425, "500 Summit Avenue"],
    ["Cedar Pharmacy", "Health", 37.772, -122.412, "600 Cedar Court"],
    ["Lantern Ramen", "Food", 37.776, -122.404, "700 Lantern Alley"],
    ["Pier Ten Gym", "Fitness", 37.8, -122.4, "800 Pier Road"],
    ["Quarry Lake", "Outdoors", 37.76, -122.44, "900 Quarry Drive"],
    [
      "Eastside Market",
      "Shopping",
      37.768,
      -122.401,
      "1000 Eastside Boulevard",
    ],
    ["Birch Museum", "Culture", 37.783, -122.427, "1100 Birch Street"],
    ["Station Bike Shop", "Shopping", 37.774, -122.433, "1200 Station Plaza"],
  ].map(([name, category, latitude, longitude, address], index) => ({
    index,
    name: String(name),
    category: String(category),
    latitude: Number(latitude),
    longitude: Number(longitude),
    address: String(address),
  }));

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
  <sn-screen title="Places">
    <vstack spacing={0}>
      <mapview testid="maps.map" height={220}>
        {#each shown as place (place.index)}
          <mapmarker
            title={place.name}
            latitude={place.latitude}
            longitude={place.longitude}
          />
        {/each}
      </mapview>
      {#if selected != null}
        <hstack spacing={12} padding>
          <vstack alignment="leading">
            <strong testid="maps.card.name">{selected.name}</strong>
            <p testid="maps.card.category">{selected.category}</p>
          </vstack>
          <spacer />
          <button testid="maps.card.open" onclick={() => (path = ["detail"])}>
            Details
          </button>
        </hstack>
      {/if}
      <input
        type="search"
        testid="maps.search"
        placeholder="Search places"
        padding={{ horizontal: 16 }}
        bind:value={query}
      />
      <scrollview>
        <vstack alignment="leading" spacing={12} padding>
          {#each shown as place (place.index)}
            <button
              testid="maps.place.{place.index}"
              onclick={() => (chosen = place.index)}
            >
              {place.name}
            </button>
          {/each}
        </vstack>
      </scrollview>
    </vstack>
  </sn-screen>
  {#if path[0] === "detail" && selected != null}
    <sn-screen title={selected.name} backbuttonhidden>
      <vstack alignment="leading" spacing={8} padding>
        <h1 testid="maps.detail.name">{selected.name}</h1>
        <p testid="maps.detail.address">{selected.address}</p>
        <button testid="maps.detail.close" onclick={() => (path = [])}>
          Close
        </button>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>
