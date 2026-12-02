<script lang="ts">
  let taps = $state(0);
</script>

<form>
  <a href="https://svelte.dev" onclick={() => (taps += 1)}
    >Open the Svelte site</a
  >
  <p>Read the <a href="https://svelte.dev/docs">docs</a> in a sentence.</p>
  <p>Taps: {taps}</p>
</form>
