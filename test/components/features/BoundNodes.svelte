<script lang="ts">
  const { show = true }: { show?: boolean } = $props();
  let chart: unknown = $state(null);
  let paragraph: unknown = $state(null);
  let version = $state(0);

  function nameOf(node: unknown): string {
    return node != null && typeof node === "object" && "name" in node
      ? String(node.name)
      : "none";
  }
</script>

{#if show}
  {#key version}
    <svg bind:this={chart} testid="chart" viewBox="0 0 10 10">
      <g><path d="M0 0L10 10" /></g>
    </svg>
  {/key}
  <p
    bind:this={() => paragraph, (node) => (paragraph = node)}
    testid="paragraph"
  >
    Hi
  </p>
{/if}
<txt testid="bound">{nameOf(chart)} {nameOf(paragraph)}</txt>
<button testid="swap" onclick={() => (version += 1)}>Swap</button>
