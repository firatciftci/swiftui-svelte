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
    <formview>
      <labeledcontent title="Kind" value="PNG image" />
      <labeledcontent title="Size" value="2.4 MB" />
    </formview>
  </sn-inspector>
{/if}
