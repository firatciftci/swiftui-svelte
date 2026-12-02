<script lang="ts">
  const { count }: { count: number } = $props();
  let taps = $state(0);
</script>

<sn-list>
  {#each { length: count }, index (index)}
    <hstack>
      <txt>Row {index}</txt>
      <button onclick={() => taps++}>Tap</button>
    </hstack>
  {/each}
</sn-list>
<txt>{taps}</txt>
