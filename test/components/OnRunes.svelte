<svelte:options runes />

<script>
  const props = $props();
</script>

<button testid="runes" type="button" {...props} on:click>runes</button>
