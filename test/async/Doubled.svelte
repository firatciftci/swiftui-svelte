<script lang="ts">
  const { count }: { count: number } = $props();

  const doubled = $derived(await Promise.resolve(count * 2));
</script>

<txt testid="doubled">{doubled}</txt>
