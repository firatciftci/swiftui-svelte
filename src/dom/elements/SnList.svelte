<script lang="ts">
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { editModeOf, setEditMode } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers, { isSet } from "../modifiers.ts";
  import { RowGroup, setRow, setRows } from "../rows.svelte.ts";

  let {
    variant = "automatic",
    editing = $bindable(),
    oneditingchange,
    ondelete,
    onmove,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-list"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLUListElement | undefined = $state();

  const mode = editModeOf();
  setEditMode(mode);
  const rows = new RowGroup({
    mode,
    deletes: () => ondelete != null,
    moves: () => onmove != null,
    delete: (indices) => emit(element, ondelete, "delete", indices),
    move: (move) => emit(element, onmove, "move", move),
  });
  setRows(rows);
  setRow(null);

  const requested = untrack(() => editing);
  if (requested != null) mode.active = isSet(requested);

  $effect.pre(() => {
    if (editing == null) return;
    const next = isSet(editing);
    untrack(() => {
      if (mode.active !== next) mode.active = next;
    });
  });

  $effect.pre(() => {
    const isActive = mode.active;
    untrack(() => {
      if (isActive === isSet(editing)) return;
      editing = isActive;
      emit(element, oneditingchange, "editingchange", isActive);
    });
  });
</script>

<ul
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  {@attach rows.contain}
  class={["sn-list", className]}
  {style}
  {...modifiers.disabled(disabled)}
  role="list"
  data-variant={variant}
  data-testid={testid}
>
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
    --sn-radius: 0;
    padding: 0;
  }

  .sn-list[data-variant="plain"] > :global(li.sn-row) {
    background: var(--sn-background);
  }
</style>
