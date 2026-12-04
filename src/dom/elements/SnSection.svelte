<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { editModeOf, hasMenu } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers from "../modifiers.ts";
  import { RowGroup, rowOf, setRow, setRows } from "../rows.svelte.ts";
  import Glyph from "./Glyph.svelte";

  let {
    header,
    footer,
    expanded = $bindable(),
    onexpandedchange,
    ondelete,
    onmove,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_header,
    sn_footer,
    sn_actions,
    sn_this,
    ...rest
  }: NativeElements["sn-section"] & {
    children?: Snippet;
    sn_header?: Snippet;
    sn_footer?: Snippet;
    sn_actions?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLElement | undefined = $state();

  const id = $props.id();
  const isMenu = hasMenu();
  const outer = rowOf();
  if (outer != null && !isMenu) outer.holdsSection = true;
  const rows = isMenu
    ? null
    : new RowGroup({
        mode: editModeOf(),
        deletes: () => ondelete != null,
        moves: () => onmove != null,
        delete: (indices) => emit(element, ondelete, "delete", indices),
        move: (move) => emit(element, onmove, "move", move),
      });
  setRows(rows);
  setRow(null);
  const isCollapsible = $derived(expanded != null || onexpandedchange != null);
  const isOpen = $derived(expanded ?? true);
  const hasHeader = $derived(sn_header != null || header != null);

  function toggle(): void {
    expanded = !isOpen;
    emit(element, onexpandedchange, "expandedchange", expanded);
  }
</script>

{#if isMenu}
  <ul
    bind:this={element}
    {@attach bindThis(sn_this)}
    {...modifiers.forwarded(rest)}
    class={["sn-menu-group", className]}
    {style}
    {...modifiers.disabled(disabled)}
    role="group"
    aria-label={header}
    data-testid={testid}
  >
    {@render children?.()}
  </ul>
{:else}
  <section
    bind:this={element}
    {@attach bindThis(sn_this)}
    {...modifiers.forwarded(rest)}
    class={["sn-section", className]}
    {style}
    {...modifiers.disabled(disabled)}
    aria-labelledby={hasHeader ? `${id}-header` : undefined}
    data-testid={testid}
  >
    {#if hasHeader}
      <h2 class="sn-section-header" id="{id}-header">
        {#if isCollapsible}
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls="{id}-rows"
            onclick={toggle}
          >
            {#if sn_header != null}{@render sn_header()}{:else}{header}{/if}
            <Glyph name={isOpen ? "expand" : "forward"} />
          </button>
        {:else if sn_header != null}
          {@render sn_header()}
        {:else}
          {header}
        {/if}
      </h2>
    {/if}
    <ul
      {@attach rows?.contain}
      class="sn-section-rows"
      id="{id}-rows"
      role="list"
      hidden={!isOpen}
    >
      {@render children?.()}
      {#if sn_actions != null}
        <li class="sn-section-actions-row">{@render sn_actions()}</li>
      {/if}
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

  .sn-section-actions-row:not(:first-child) {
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
