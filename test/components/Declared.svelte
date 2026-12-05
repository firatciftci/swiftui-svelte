<script lang="ts">
  const { faded = false }: { faded?: boolean } = $props();
</script>

<div opacity={faded ? 0.5 : undefined} background={undefined}>
  <p>Declared</p>
</div>
