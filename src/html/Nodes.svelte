<script lang="ts">
  import type { HtmlNode } from "./parse.ts";
  import Nodes from "./Nodes.svelte";

  const { nodes }: { nodes: Array<HtmlNode> } = $props();
</script>

{#each nodes as node, index (index)}
  {#if typeof node === "string"}
    {node}
  {:else if node.children.length === 0}
    <svelte:element this={node.tag} {...node.attributes} />
  {:else}
    <svelte:element this={node.tag} {...node.attributes}>
      <Nodes nodes={node.children} />
    </svelte:element>
  {/if}
{/each}
