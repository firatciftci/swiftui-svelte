<script lang="ts">
  let isShown = $state(false);
  let isLoading = $state(false);
  let count = $state(0);

  function forever(): Promise<string> {
    return new Promise(() => {});
  }
</script>

<button
  testid="show"
  onclick={() => {
    isShown = true;
    isLoading = true;
  }}>Show</button
>

{#if isShown}
  Hi
{:else}
  {#if isShown || !isShown}
    <button testid="count" onclick={() => count++}>{count}</button>
  {/if}
{/if}

{#if isLoading}
  {await forever()}
{/if}
