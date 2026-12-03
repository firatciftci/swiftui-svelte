<script lang="ts">
  const { extra }: { extra: Record<string, unknown> } = $props();
  const typo: string = "pq";
</script>

<vstack data-loc="src/Located.svelte:5:1">
  <p data-loc="src/Located.svelte:6:3" {...extra}>Located</p>
  <svelte:element this={typo} data-loc="src/Located.svelte:7:3"
  ></svelte:element>
</vstack>
