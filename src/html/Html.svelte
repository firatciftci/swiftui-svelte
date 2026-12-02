<script lang="ts">
  import Nodes from "./Nodes.svelte";
  import { parseHtml } from "./parse.ts";

  const { html, schemes }: { html: unknown; schemes?: ReadonlyArray<string> } =
    $props();
  const nodes = $derived(
    parseHtml(html == null ? "" : String(html), { schemes }),
  );
</script>

<Nodes {nodes} />
