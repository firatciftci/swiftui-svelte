<script lang="ts">
  const { className, padding }: { className: string; padding?: number } =
    $props();
</script>

<button class={className} {padding}>
  <p>Classes</p>
</button>
