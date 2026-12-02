<script lang="ts">
  import { state } from "./state.svelte.ts";
</script>

<sn-list padding={state.padding}>
  {#each state.items as item (item)}
    <txt>{item}</txt>
  {/each}
</sn-list>
{#if state.show}
  <hr />
{:else}
  <spacer />
{/if}
