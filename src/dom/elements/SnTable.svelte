<script lang="ts">
  import type { Snippet } from "svelte";
  import type { DetailHandler, NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import type { Selected, Tag } from "../selection.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers, { isSet } from "../modifiers.ts";
  import { RowSelection } from "../selection.ts";
  import { setTable, TableModel } from "../table.svelte.ts";

  let {
    multiple,
    selection = $bindable(),
    onselectionchange,
    sort = $bindable(),
    onsortchange,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_columns,
    sn_this,
    ...rest
  }: Omit<
    NativeElements["sn-table"],
    "multiple" | "selection" | "onselectionchange" | "bind:selection"
  > & {
    multiple?: boolean;
    selection?: Tag | null | Array<Tag>;
    onselectionchange?: DetailHandler<Tag | null> | DetailHandler<Array<Tag>>;
    children?: Snippet;
    sn_columns?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLDivElement | undefined = $state();

  const table = new TableModel({
    selection: new RowSelection({
      multiple: () => isSet(multiple),
      value: () => selection,
      change: (value) => {
        selection = value;
        emit(
          element,
          onselectionchange as DetailHandler<Selected> | undefined,
          "selectionchange",
          value,
        );
      },
    }),
    selectable: () =>
      isSet(multiple) || selection !== undefined || onselectionchange != null,
    sortable: () => sort !== undefined || onsortchange != null,
    sort: () => sort,
    resort: (next) => {
      sort = next;
      emit(element, onsortchange, "sortchange", next);
    },
  });
  setTable(table);
</script>

<div
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-table", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <table
    role={table.selectable ? "grid" : undefined}
    aria-multiselectable={table.selectable && table.selection.multiple
      ? "true"
      : undefined}
    tabindex={table.selectable && table.active == null ? 0 : undefined}
    onfocus={table.focus}
    onfocusin={table.focusin}
    onclick={table.click}
    onkeydown={table.keydown}
  >
    <thead>
      <tr {@attach table.observe}>
        {@render sn_columns?.()}
      </tr>
    </thead>
    <tbody bind:this={table.body}>
      {@render children?.()}
    </tbody>
  </table>
</div>

<style>
  .sn-table {
    flex-grow: 1;
    align-self: stretch;
    overflow: auto;
    min-block-size: 0;
  }

  table {
    inline-size: 100%;
    border-collapse: collapse;
    border-spacing: 0;
  }

  table:focus-visible {
    outline: 2px solid var(--sn-tint);
    outline-offset: -2px;
  }

  thead {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    background: var(--sn-background);
  }

  tbody > :global(tr > td.sn-cell) {
    padding: 0.5rem 0.75rem;
    border-block-start: 0.5px solid var(--sn-separator);
    overflow-wrap: anywhere;
    vertical-align: middle;
  }

  tbody > :global(tr:focus-visible) {
    outline: 2px solid var(--sn-tint);
    outline-offset: -2px;
  }

  tbody > :global(tr[aria-selected="true"] > td.sn-cell) {
    background: var(--sn-tint);
    color: white;
  }

  @media (width < 48rem) {
    .sn-table {
      padding: 0.5rem 1rem 1rem;
      background: var(--sn-grouped);
    }

    thead {
      display: none;
    }

    tbody > :global(tr > td.sn-cell:not(:first-child)) {
      display: none;
    }

    tbody > :global(tr > td.sn-cell) {
      padding: 0.6875rem 1rem;
      background: var(--sn-secondary-grouped);
    }

    tbody > :global(tr:first-child > td.sn-cell) {
      border-block-start: 0;
      border-start-start-radius: var(--sn-radius);
      border-start-end-radius: var(--sn-radius);
    }

    tbody > :global(tr:last-child > td.sn-cell) {
      border-end-start-radius: var(--sn-radius);
      border-end-end-radius: var(--sn-radius);
    }
  }
</style>
