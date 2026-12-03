<script lang="ts">
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
  const pointer = { inside: false };
  const track = (event: PointerEvent) =>
    (pointer.inside = event.type !== "pointerleave");
</script>

<zstack onpointerenter={track} onpointerleave={track}>
  {@render children()}
</zstack>
