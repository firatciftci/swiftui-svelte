<script lang="ts">
  const { title = "Hello" }: { title?: string } = $props();
  let count = $state(0);
</script>

<div class="flex flex-col items-center gap-0.5 w-fit">
  <p>{title}</p>
  <button onclick={() => count++}>Tapped {count}</button>
</div>
