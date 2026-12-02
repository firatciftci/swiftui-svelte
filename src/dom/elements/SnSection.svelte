<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { hasMenu } from "../context.svelte.ts";
  import Glyph from "./Glyph.svelte";

  let {
    header,
    footer,
    expanded = $bindable(),
    onexpandedchange,
    class: className,
    style,
    children,
    sn_header,
    sn_footer,
  }: NativeElements["sn-section"] & {
    children?: Snippet;
    sn_header?: Snippet;
    sn_footer?: Snippet;
  } = $props();

  const id = $props.id();
  const isMenu = hasMenu();
  const isCollapsible = $derived(expanded != null || onexpandedchange != null);
  const isOpen = $derived(expanded ?? true);

  function toggle(): void {
    expanded = !isOpen;
    onexpandedchange?.(expanded);
  }
</script>

{#if isMenu}
  <ul class="sn-menu-group" role="group" aria-label={header}>
    {@render children?.()}
  </ul>
{:else}
  <section
    class={["sn-section", className]}
    {style}
    aria-labelledby={header == null ? undefined : `${id}-header`}
  >
    {#if sn_header != null}
      <div class="sn-section-header">{@render sn_header()}</div>
    {:else if header != null}
      <h2 class="sn-section-header" id="{id}-header">
        {#if isCollapsible}
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls="{id}-rows"
            onclick={toggle}
          >
            {header}
            <Glyph name={isOpen ? "expand" : "forward"} />
          </button>
        {:else}
          {header}
        {/if}
      </h2>
    {/if}
    <ul class="sn-section-rows" id="{id}-rows" role="list" hidden={!isOpen}>
      {@render children?.()}
    </ul>
    {#if !isCollapsible}
      {#if sn_footer != null}
        <div class="sn-section-footer">{@render sn_footer()}</div>
      {:else if footer != null}
        <p class="sn-section-footer">{footer}</p>
      {/if}
    {/if}
  </section>
{/if}

<style>
  .sn-section {
    margin-block-end: 1.5rem;
  }

  .sn-section-header {
    margin: 0;
    padding: 0.25rem 1rem 0.375rem;
    font-size: 0.8125rem;
    font-weight: 400;
    text-transform: uppercase;
    color: var(--sn-secondary-label);
  }

  .sn-section-header button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    inline-size: 100%;
    font: inherit;
    text-transform: inherit;
    color: inherit;
  }

  .sn-section-rows {
    margin: 0;
    padding: 0;
    list-style: none;
    border-radius: var(--sn-radius);
    background: var(--sn-secondary-grouped);
    overflow: hidden;
  }

  .sn-section-rows > :global(li.sn-row) {
    padding: 0.6875rem 1rem;
  }

  .sn-section-rows > :global(li.sn-row:empty) {
    display: none;
  }

  .sn-section-rows > :global(li.sn-row + li.sn-row) {
    border-block-start: 0.5px solid var(--sn-separator);
  }

  .sn-section-footer {
    margin: 0;
    padding: 0.375rem 1rem 0;
    font-size: 0.8125rem;
    color: var(--sn-secondary-label);
  }

  .sn-menu-group {
    margin: 0;
    padding: 0.25rem 0;
    list-style: none;
    border-block-start: 0.5rem solid var(--sn-fill);
  }

  .sn-menu-group:first-child {
    border-block-start: 0;
  }
</style>
