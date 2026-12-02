<script lang="ts">
  import { table } from "./bench.svelte.ts";

  let selected = $state(0);
</script>

<sn-list>
  {#each table.rows as row (row.id)}
    <hstack>
      <txt weight={selected === row.id ? "bold" : "regular"}>{row.label}</txt>
      <button onclick={() => (selected = row.id)}>Select</button>
    </hstack>
  {/each}
</sn-list>
