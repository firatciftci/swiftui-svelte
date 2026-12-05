<script lang="ts">
  const { count }: { count: number } = $props();
  let taps = $state(0);
</script>

<sn-list>
  {#each { length: count }, index (index)}
    <div class="flex items-center gap-2 w-fit">
      <p>Row {index}</p>
      <button onclick={() => taps++}>Tap</button>
    </div>
  {/each}
</sn-list>
<p>{taps}</p>
