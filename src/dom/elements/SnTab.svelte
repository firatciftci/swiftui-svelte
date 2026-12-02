<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { TabHandle } from "../context.svelte.ts";
  import { getTabGroup, getTabs, hasTabGroup } from "../context.svelte.ts";

  const {
    title,
    symbol,
    badge,
    role,
    value,
    class: className,
    style,
    children,
  }: NativeElements["sn-tab"] & { children?: Snippet } = $props();

  const id = $props.id();
  const tabs = getTabs();
  const group = hasTabGroup() ? getTabGroup() : null;

  const handle: TabHandle = {
    get title() {
      return title;
    },
    get symbol() {
      return symbol;
    },
    get badge() {
      return badge;
    },
    get role() {
      return role;
    },
    get value() {
      return value ?? tabs.position(handle);
    },
    get group() {
      return group?.title;
    },
    id,
  };
  onDestroy(tabs.add(handle));

  const isSelected = $derived(tabs.current === handle.value);
  let hasShown = $state(false);
  $effect.pre(() => {
    if (isSelected) hasShown = true;
  });
</script>

<div
  class={["sn-tab-panel", className]}
  {style}
  role="tabpanel"
  id="{id}-panel"
  aria-labelledby="{id}-tab"
  inert={!isSelected}
  data-hidden={isSelected ? undefined : ""}
>
  {#if isSelected || hasShown}
    {@render children?.()}
  {/if}
</div>

<style>
  .sn-tab-panel {
    grid-area: 1 / 1;
    display: flex;
    flex-direction: column;
    min-block-size: 0;
  }

  .sn-tab-panel > :global(*) {
    flex: 1;
    min-block-size: 0;
  }

  .sn-tab-panel[data-hidden] {
    visibility: hidden;
  }
</style>
