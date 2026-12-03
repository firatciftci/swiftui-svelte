<script lang="ts">
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
  const pointer = { inside: false };
</script>

<zstack
  onhover={({ detail: event }) => (pointer.inside = event.phase !== "exit")}
>
  {@render children()}
</zstack>
