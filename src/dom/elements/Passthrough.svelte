<script lang="ts">
  import type { Snippet } from "svelte";
  import { dev } from "../kit-environment.ts";

  const {
    name,
    children,
    ...attachments
  }: { name: string; children?: Snippet } = $props();

  $effect(() => {
    if (dev && Object.getOwnPropertySymbols(attachments).length > 0)
      console.warn(
        `<${name}> has no web element, so bind:this on it stays undefined on the web.`,
      );
  });
</script>

{@render children?.()}
