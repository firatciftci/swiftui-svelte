<script lang="ts">
  let open = $state(false);
</script>

<button variant="bordered" onclick={() => (open = !open)}
  >Show the inspector</button
>
{#if open}
  <sn-inspector
    columnwidth={{ min: 240, ideal: 300 }}
    detents={["medium", "large"]}
    onpresentedchange={() => (open = false)}
  >
    <form>
      <label>Kind <output>PNG image</output></label>
      <label>Size <output>2.4 MB</output></label>
    </form>
  </sn-inspector>
{/if}
