<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { getInspectorHost, hasInspectorHost } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers from "../modifiers.ts";
  import SnDialog from "./SnDialog.svelte";

  let {
    presented = $bindable(true),
    onpresentedchange,
    columnwidth,
    detents,
    dragindicator,
    closedby,
    backgroundinteraction,
    cornerradius,
    presentationbackground,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-inspector"] & {
    presented?: boolean;
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const narrow = new MediaQuery("width < 48rem", false);
  const host = hasInspectorHost() ? getInspectorHost() : null;
  const isShown = $derived(presented !== false);

  if (host != null)
    onDestroy(
      host.show({
        get isColumn() {
          return isShown && !narrow.current;
        },
        column,
      }),
    );

  function dismiss(event: Event): void {
    if (event.defaultPrevented || !(event.currentTarget instanceof HTMLElement))
      return;
    presented = false;
    emit(event.currentTarget, onpresentedchange, "presentedchange", false);
  }
</script>

{#snippet column()}
  <aside
    {@attach bindThis(sn_this)}
    {...modifiers.forwarded(rest)}
    class={["sn-inspector", className]}
    style={[modifiers.columnWidth(columnwidth), style]
      .filter((part) => part != null && part !== "")
      .join("; ")}
    {...modifiers.disabled(disabled)}
    data-testid={testid}
  >
    {@render children?.()}
  </aside>
{/snippet}

{#if isShown}
  {#if narrow.current}
    <SnDialog
      open
      {detents}
      {dragindicator}
      {closedby}
      {backgroundinteraction}
      {cornerradius}
      {presentationbackground}
      {testid}
      class={className}
      {style}
      {disabled}
      {sn_this}
      oncancel={dismiss}
    >
      {@render children?.()}
    </SnDialog>
  {:else if host == null}
    {@render column()}
  {/if}
{/if}

<style>
  .sn-inspector {
    display: flex;
    flex: none;
    flex-direction: column;
    box-sizing: border-box;
    inline-size: 20rem;
    min-block-size: 0;
    padding-block: 0.5rem;
    overflow-y: auto;
    background: var(--sn-grouped);
    border-inline-start: 0.5px solid var(--sn-separator);
  }

  .sn-inspector > :global(*) {
    flex-shrink: 0;
  }
</style>
