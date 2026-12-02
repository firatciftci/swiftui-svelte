<script lang="ts">
  import Nodes from "./Nodes.svelte";
  import { parseHtml } from "./parse.ts";

  const { html }: { html: unknown } = $props();
  const nodes = $derived(parseHtml(html == null ? "" : String(html)));
</script>

<Nodes {nodes} />
