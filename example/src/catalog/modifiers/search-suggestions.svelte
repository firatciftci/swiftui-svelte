<script lang="ts">
  const cities = ["Amsterdam", "Berlin", "Chicago", "Lisbon", "Tokyo"];
  let query = $state("");
  const suggestions = $derived(
    query === ""
      ? []
      : cities.filter((city) =>
          city.toLowerCase().startsWith(query.toLowerCase()),
        ),
  );
</script>

<sn-list>
  <p color="secondary">Type a letter to see suggestions.</p>
</sn-list>
<sn-search
  value={query}
  oninput={({ detail: value }) => (query = value)}
  prompt="Cities"
>
  {#each suggestions as city (city)}
    <sn-label title={city} icon="sf:building.2" ios:completion={city} />
  {/each}
</sn-search>
