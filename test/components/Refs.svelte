<script lang="ts">
  import { field, list } from "./refs.ts";
  import { state } from "./state.svelte.ts";
</script>

<sn-list testid="list" {@attach list}>
  {#each state.items as item (item)}
    <p>{item}</p>
  {/each}
</sn-list>
{#if state.show}
  <input testid="field" {@attach field} />
{/if}
