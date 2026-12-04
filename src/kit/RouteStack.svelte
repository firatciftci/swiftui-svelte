<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Entry } from "./client.svelte.ts";
  import { setRouteStack } from "./route-stack.ts";

  const { stack, children }: { stack: Array<Entry>; children: Snippet } =
    $props();

  setRouteStack({
    get depth() {
      return stack.length - 1;
    },
    urlAt: (depth) => stack[depth]?.url,
  });
</script>

{@render children()}
