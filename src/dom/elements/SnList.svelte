<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";

  const {
    variant = "automatic",
    class: className,
    style,
    children,
  }: NativeElements["sn-list"] & { children?: Snippet } = $props();
</script>

<ul class={["sn-list", className]} {style} role="list" data-variant={variant}>
  {@render children?.()}
</ul>

<style>
  .sn-list {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0.5rem 1rem 1rem;
    list-style: none;
  }

  .sn-list > :global(li.sn-row:empty) {
    display: none;
  }

  .sn-list > :global(li.sn-row:not(:has(> .sn-section))) {
    padding: 0.6875rem 1rem;
    background: var(--sn-secondary-grouped);
    border-block-start: 0.5px solid var(--sn-separator);
  }

  .sn-list > :global(li.sn-row:not(:has(> .sn-section)):first-child),
  .sn-list
    > :global(
      li.sn-row:has(> .sn-section) + li.sn-row:not(:has(> .sn-section))
    ) {
    border-block-start: 0;
    border-start-start-radius: var(--sn-radius);
    border-start-end-radius: var(--sn-radius);
  }

  .sn-list > :global(li.sn-row:not(:has(> .sn-section)):last-child),
  .sn-list
    > :global(
      li.sn-row:not(:has(> .sn-section)):has(+ li.sn-row > .sn-section)
    ) {
    border-end-start-radius: var(--sn-radius);
    border-end-end-radius: var(--sn-radius);
  }

  .sn-list[data-variant="plain"] {
    padding: 0;
  }

  .sn-list[data-variant="plain"] > :global(li.sn-row) {
    border-radius: 0 !important;
    background: var(--sn-background);
  }

  .sn-list :global(li.sn-row > .sn-link),
  .sn-list :global(li.sn-row > a:only-child),
  .sn-list :global(li.sn-row > button:only-child) {
    margin: -0.6875rem -1rem;
    padding: 0.6875rem 1rem;
    inline-size: calc(100% + 2rem);
    box-sizing: border-box;
  }

  .sn-list :global(li.sn-row > a:only-child) {
    display: block;
  }
</style>
