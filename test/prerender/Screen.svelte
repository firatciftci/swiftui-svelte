<script lang="ts">
  const { title = "Hello" }: { title?: string } = $props();
  let count = $state(0);
</script>

<vstack>
  <txt>{title}</txt>
  <btn onclick={() => count++}>Tapped {count}</btn>
</vstack>
