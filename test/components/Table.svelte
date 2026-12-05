<script lang="ts">
  import { table } from "./bench.svelte.ts";

  let selected = $state(0);
</script>

<sn-list>
  {#each table.rows as row (row.id)}
    <div class="flex items-center gap-2 w-fit">
      <p weight={selected === row.id ? "bold" : "regular"}>{row.label}</p>
      <button onclick={() => (selected = row.id)}>Select</button>
    </div>
  {/each}
</sn-list>
