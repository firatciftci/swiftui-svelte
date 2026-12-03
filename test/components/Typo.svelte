<script lang="ts">
  const { extra }: { extra: Record<string, unknown> } = $props();
  const typo: string = "pp";
</script>

<p padding={4} {...extra}>Hello</p>
<svelte:element this={typo}></svelte:element>
