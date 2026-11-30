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

<list>
  <txt testid="search-count">Searches: {searches}</txt>
  {#each matches as fruit (fruit)}
    <txt>{fruit}</txt>
  {/each}
  {#if matches.length === 0}
    <contentunavailableview variant="search" {query} />
  {/if}
</list>
<searchable
  value={query}
  debounce={1000}
  oninput={(value) => {
    query = value;
    searches += 1;
  }}
  prompt="Fruits"
></searchable>
