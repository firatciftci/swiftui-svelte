<script lang="ts">
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
  const pointer = { inside: false };
</script>

<div
  onpointerenter={() => (pointer.inside = true)}
  onpointerleave={() => (pointer.inside = false)}
>
  {@render children()}
</div>
