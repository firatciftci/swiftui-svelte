<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";
  import { isTag } from "../selection.ts";
  import { getTable } from "../table.svelte.ts";

  const {
    tag,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-table-row"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const table = getTable();
  let element: HTMLTableRowElement | undefined = $state();
</script>

<tr
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  {@attach table.row(() => (isTag(tag) ? tag : undefined))}
  class="sn-table-row"
  aria-selected={table.selectable ? table.selection.has(tag) : undefined}
  tabindex={table.selectable ? (table.active === element ? 0 : -1) : undefined}
>
  {@render children?.()}
</tr>
