<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Menus";

  const chosen: Array<string> = $state([]);
  let query = $state("");
  let isSearching = $state(true);
</script>

<sn-menu title="Actions" testid="actions">
  <button onclick={() => chosen.push("Reply")}>Reply</button>
  <sn-menu title="Move To">
    <button onclick={() => chosen.push("Archive")}>Archive</button>
    <button onclick={() => chosen.push("Trash")}>Trash</button>
  </sn-menu>
  <button onclick={() => chosen.push("Forward")}>Forward</button>
</sn-menu>
<p testid="chosen">Chosen: {chosen.join(", ")}</p>
{#if isSearching}
  <sn-search bind:value={query} debounce={300} prompt="Search later"
  ></sn-search>
{/if}
<button type="button" onclick={() => (isSearching = false)}
  >Stop Searching</button
>
<p testid="query">Query: {query}</p>
