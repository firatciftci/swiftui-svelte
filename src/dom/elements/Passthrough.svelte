<script lang="ts">
  import type { Snippet } from "svelte";
  import { dev } from "../kit-environment.ts";

  let {
    children,
    element = $bindable(),
    sn_tag,
  }: { children?: Snippet; element?: HTMLElement; sn_tag?: string } = $props();

  $effect(() => {
    if (sn_tag != null && element == null && dev)
      console.warn(
        `<${sn_tag}> has no web element, so bind:this on it stays undefined on the web.`,
      );
  });
</script>

{@render children?.()}
