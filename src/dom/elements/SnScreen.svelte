<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";

  const {
    title = "",
    subtitle,
    titledisplaymode = "automatic",
    navbarvisibility,
    testid,
    class: className,
    style,
    children,
  }: NativeElements["sn-screen"] & { children?: Snippet } = $props();

  const id = $props.id();
  const isInline = $derived(titledisplaymode === "inline");
  const isBarHidden = $derived(
    navbarvisibility === "hidden" || navbarvisibility === false,
  );
</script>

{#snippet heading()}
  <h1 id="{id}-title">{title}</h1>
  {#if subtitle != null && subtitle !== ""}<p>{subtitle}</p>{/if}
{/snippet}

<section
  class={["sn-screen", className]}
  {style}
  aria-labelledby="{id}-title"
  data-testid={testid}
>
  <header class="sn-bar" hidden={isBarHidden}>
    {#if isInline}
      <div class="sn-inline-title">{@render heading()}</div>
    {/if}
  </header>
  <div class="sn-scroll">
    {#if !isInline && title !== ""}
      <div class="sn-large-title">{@render heading()}</div>
    {/if}
    {@render children?.()}
  </div>
</section>

<style>
  .sn-screen {
    --sn-bar-height: 2.75rem;
    position: relative;
    display: flex;
    flex-direction: column;
    min-block-size: 0;
    block-size: 100%;
    background: var(--sn-grouped);
  }

  .sn-bar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    block-size: var(--sn-bar-height);
    padding: 0 1rem;
    box-sizing: border-box;
    background: var(--sn-bar);
  }

  .sn-bar[hidden] {
    display: none;
  }

  .sn-inline-title {
    flex: 1;
    text-align: center;
    min-inline-size: 0;
  }

  .sn-inline-title h1 {
    margin: 0;
    font-size: 1.0625rem;
    font-weight: 600;
  }

  .sn-inline-title p,
  .sn-large-title p {
    margin: 0;
    color: var(--sn-secondary-label);
    font-size: 0.8125rem;
  }

  .sn-scroll {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-block-end: 1.5rem;
  }

  .sn-scroll > :global(*) {
    flex-shrink: 0;
  }

  .sn-large-title {
    padding: 0.25rem 1rem 0.5rem;
  }

  .sn-large-title h1 {
    margin: 0;
    font-size: 2.125rem;
    font-weight: 700;
    line-height: 1.2;
  }
</style>
