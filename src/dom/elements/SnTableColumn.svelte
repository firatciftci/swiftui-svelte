<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import type { ColumnHandle } from "../table.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";
  import { getTable } from "../table.svelte.ts";

  const {
    id,
    title,
    width,
    sn_this,
    ...rest
  }: NativeElements["sn-table-column"] & { sn_this?: ThisBinding } = $props();

  const table = getTable();
  const handle: ColumnHandle = {};
  onDestroy(table.add(handle));

  const key = $derived(id ?? table.position(handle));
  const order = $derived(table.sortable ? table.order(key) : undefined);
</script>

<th
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  {@attach (node) => untrack(() => table.place(handle, node))}
  class="sn-table-column"
  scope="col"
  style={modifiers.columnWidth(width)}
  aria-sort={order == null
    ? undefined
    : order === "forward"
      ? "ascending"
      : "descending"}
>
  {#if table.sortable}
    <button type="button" onclick={() => table.sortBy(key)}>
      {title}
      <span class="sn-sort" aria-hidden="true" data-order={order}></span>
    </button>
  {:else}
    {title}
  {/if}
</th>

<style>
  .sn-table-column {
    padding: 0.375rem 0.75rem;
    box-sizing: border-box;
    border-block-end: 0.5px solid var(--sn-separator);
    color: var(--sn-secondary-label);
    font-size: 0.8125rem;
    font-weight: 600;
    text-align: start;
    white-space: nowrap;
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0;
    font: inherit;
    color: inherit;
  }

  .sn-sort[data-order]::after {
    content: "\25B2";
    font-size: 0.625rem;
  }

  .sn-sort[data-order="reverse"]::after {
    content: "\25BC";
  }
</style>
