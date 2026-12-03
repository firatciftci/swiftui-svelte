<script lang="ts">
  const { title = "Hello" }: { title?: string } = $props();
  let count = $state(0);
</script>

<vstack>
  <p>{title}</p>
  <button onclick={() => count++}>Tapped {count}</button>
</vstack>
