<script lang="ts">
  import Throws from "./Throws.svelte";
</script>

<svelte:boundary>
  <Throws />
  {#snippet failed(error)}
    <p testid="failed"
      >{error instanceof Error ? error.message : "Failed"}</p
    >
  {/snippet}
</svelte:boundary>
