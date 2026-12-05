<script lang="ts">
  import Doubled from "./Doubled.svelte";

  const { fails = false }: { fails?: boolean } = $props();

  let count = $state(1);

  function load(value: number): Promise<string> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (fails) reject(new Error("Offline"));
        else resolve(`Loaded ${String(value)}`);
      }, 1);
    });
  }
</script>

<svelte:boundary>
  <div class="flex flex-col items-center gap-0.5">
    <p testid="value">{await load(count)}</p>
    <Doubled {count} />
    <button testid="next" onclick={() => (count += 1)}>Next</button>
  </div>
  {#snippet pending()}
    <p testid="pending">Loading</p>
  {/snippet}
  {#snippet failed(error)}
    <p testid="failed">{error instanceof Error ? error.message : "Failed"}</p>
  {/snippet}
</svelte:boundary>
