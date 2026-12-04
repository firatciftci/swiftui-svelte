<script lang="ts">
  import type { Snippet } from "svelte";
  import { dev } from "../kit-environment.ts";

  const { children, sn_tag }: { children?: Snippet; sn_tag?: string } =
    $props();

  $effect(() => {
    if (sn_tag != null && dev)
      console.warn(
        `<${sn_tag}> has no web element, so bind:this on it stays undefined on the web.`,
      );
  });
</script>

{@render children?.()}
