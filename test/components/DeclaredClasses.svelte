<script lang="ts">
  const { on }: { on: boolean } = $props();
</script>

<button class={on ? "bg-white" : ""} class:p-4={on}>
  <p>Classes</p>
</button>
