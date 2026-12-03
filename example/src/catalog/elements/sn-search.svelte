<script lang="ts">
  const fruits = ["Apple", "Banana", "Cherry", "Grape", "Mango", "Peach"];
  let query = $state("");
  let searches = $state(0);
  const matches = $derived(
    fruits.filter((fruit) =>
      fruit.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
</script>

<sn-list>
  <p testid="search-count">Searches: {searches}</p>
  {#each matches as fruit (fruit)}
    <p>{fruit}</p>
  {/each}
  {#if matches.length === 0}
    <sn-empty variant="search" {query} />
  {/if}
</sn-list>
<sn-search
  value={query}
  debounce={1000}
  oninput={({ detail: value }) => {
    query = value;
    searches += 1;
  }}
  prompt="Fruits"
></sn-search>
