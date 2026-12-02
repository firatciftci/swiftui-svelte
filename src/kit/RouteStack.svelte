<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Entry } from "./client.svelte.ts";
  import { setRouteStack } from "./route-stack.ts";

  const {
    stack,
    tab,
    children,
  }: { stack: Array<Entry>; tab: number; children: Snippet } = $props();

  setRouteStack({
    get tab() {
      return tab;
    },
    urlAt: (depth) => stack[depth]?.url,
  });
</script>

{@render children()}
