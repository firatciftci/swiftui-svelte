<script lang="ts">
  const { on }: { on: boolean } = $props();
</script>

<vstack class={on ? "bg-white" : ""} class:p-4={on}>
  <p>Classes</p>
</vstack>
