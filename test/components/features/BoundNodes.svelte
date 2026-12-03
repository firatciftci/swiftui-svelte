<script lang="ts">
  const { show = true }: { show?: boolean } = $props();
  let chart: SVGSVGElement | null = $state(null);
  let paragraph: HTMLParagraphElement | null = $state(null);
  let version = $state(0);

  function nameOf(node: Element | null): string {
    return node?.localName ?? "none";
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
<p testid="bound">{nameOf(chart)} {nameOf(paragraph)}</p>
<button testid="swap" onclick={() => (version += 1)}>Swap</button>
