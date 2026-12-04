<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import type { TabHandle } from "../context.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { EditMode, getTabs, setEditMode } from "../context.svelte.ts";
  import modifiers from "../modifiers.ts";

  const {
    title,
    icon,
    badge,
    value,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-tab"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const id = $props.id();
  setEditMode(new EditMode());
  const tabs = getTabs();

  const handle: TabHandle = {
    get title() {
      return title;
    },
    get icon() {
      return icon;
    },
    get badge() {
      return badge;
    },
    get value() {
      return value ?? tabs.position(handle);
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
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-tab-panel", className]}
  {style}
  {...modifiers.disabled(disabled)}
  role="tabpanel"
  id="{id}-panel"
  aria-labelledby="{id}-tab"
  inert={!isSelected}
  data-hidden={isSelected ? undefined : ""}
  data-testid={testid}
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
    content-visibility: hidden;
  }
</style>
