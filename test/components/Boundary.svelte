<script lang="ts">
  import { state } from "./state.svelte.ts";

  function check(label: string): string {
    if (label === "boom") throw new Error("bad label");
    return label;
  }
</script>

<div class="flex flex-col items-center gap-0.5 w-fit">
  <svelte:boundary>
    <p>{check(state.label)}</p>
    {#snippet failed(error, reset)}
      <p testid="failed">{error instanceof Error ? error.message : "error"}</p>
      <button
        testid="retry"
        onclick={() => {
          state.label = "fine";
          reset();
        }}>Retry</button
      >
    {/snippet}
  </svelte:boundary>
</div>
