<script lang="ts">
  const { extra }: { extra: Record<string, unknown> } = $props();
  const typo: string = "txtt";
</script>

<txt padding={4} {...extra}>Hello</txt>
<svelte:element this={typo}></svelte:element>
