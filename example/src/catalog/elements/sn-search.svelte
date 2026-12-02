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
  <txt testid="search-count">Searches: {searches}</txt>
  {#each matches as fruit (fruit)}
    <txt>{fruit}</txt>
  {/each}
  {#if matches.length === 0}
    <sn-empty variant="search" {query} />
  {/if}
</sn-list>
<sn-search
  value={query}
  debounce={1000}
  oninput={(value) => {
    query = value;
    searches += 1;
  }}
  prompt="Fruits"
></sn-search>
