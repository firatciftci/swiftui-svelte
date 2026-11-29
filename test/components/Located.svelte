<script lang="ts">
  const { extra }: { extra: Record<string, unknown> } = $props();
  const typo: string = "tx";
</script>

<vstack data-loc="src/Located.svelte:5:1">
  <txt data-loc="src/Located.svelte:6:3" {...extra}>Located</txt>
  <svelte:element this={typo} data-loc="src/Located.svelte:7:3"
  ></svelte:element>
</vstack>
