<script lang="ts">
  import Throws from "./Throws.svelte";
</script>

<svelte:boundary>
  <Throws />
  {#snippet failed(error)}
    <txt testid="failed"
      >{error instanceof Error ? error.message : "Failed"}</txt
    >
  {/snippet}
</svelte:boundary>
