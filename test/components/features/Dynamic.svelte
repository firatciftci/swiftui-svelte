<script lang="ts">
  const { tag = "txt" }: { tag?: string } = $props();

  const attributes = { testid: "dynamic" };
</script>

<svelte:element this={tag} {...attributes}>Dynamic</svelte:element>
