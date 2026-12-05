<script lang="ts">
  import type { Layer as LayerNode } from "./client.svelte.ts";
  import Layer from "./Layer.svelte";

  const { chain, index = 0 }: { chain: Array<LayerNode>; index?: number } =
    $props();
  const layer = $derived(chain[index]);
</script>

{#if layer?.kind === "layout"}
  <layer.component data={layer.data} params={layer.params}>
    <Layer {chain} index={index + 1} />
  </layer.component>
{:else if layer?.kind === "page"}
  <layer.component data={layer.data} params={layer.params} />
{:else if layer?.kind === "error"}
  {#if layer.component != null}
    <layer.component />
  {:else}
    <div
      style="display:flex;flex-direction:column;align-items:center;gap:2px;width:100%;height:100%"
    >
      <div style="flex:1 1 0%"></div>
      <p font="largeTitle" weight="bold">{layer.status}</p>
      <p color="secondary">{layer.message}</p>
      <div style="flex:1 1 0%"></div>
    </div>
  {/if}
{/if}
