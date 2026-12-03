<script lang="ts">
  import type { Snippet } from "svelte";
  import { ref } from "@sveltenative/swiftui";

  const { children }: { children: Snippet } = $props();
  const frame = ref();
  const pointer = { inside: false };
</script>

<zstack
  {@attach frame}
  onhover={({ detail: event }) => (pointer.inside = event.phase !== "exit")}
>
  {@render children()}
</zstack>
