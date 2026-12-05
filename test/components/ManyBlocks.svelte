<script lang="ts">
  import { state } from "./state.svelte.ts";

  const { count }: { count: number } = $props();
  const rows = $derived(Array.from({ length: count }, (_, index) => index));
</script>

<div class="flex flex-col items-center gap-0.5 w-fit">
  {#each rows as row (row)}
    {#if state.show}
      <p>{row}</p>
    {/if}
  {/each}
</div>
