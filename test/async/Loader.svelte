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
  <vstack>
    <txt testid="value">{await load(count)}</txt>
    <Doubled {count} />
    <button testid="next" onclick={() => (count += 1)}>Next</button>
  </vstack>
  {#snippet pending()}
    <txt testid="pending">Loading</txt>
  {/snippet}
  {#snippet failed(error)}
    <txt testid="failed"
      >{error instanceof Error ? error.message : "Failed"}</txt
    >
  {/snippet}
</svelte:boundary>
