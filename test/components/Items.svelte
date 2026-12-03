<script lang="ts">
  import { state } from "./state.svelte.ts";
</script>

<sn-list padding={state.padding}>
  {#each state.items as item (item)}
    <p>{item}</p>
  {/each}
</sn-list>
{#if state.show}
  <hr />
{:else}
  <progress />
{/if}
