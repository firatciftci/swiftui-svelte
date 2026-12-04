<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import {
    getScreen,
    hasScreen,
    SplitModel,
    stackOf,
  } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers from "../modifiers.ts";
  import Glyph from "./Glyph.svelte";

  const {
    value,
    onclick,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-link"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLButtonElement | undefined = $state();

  const stack = stackOf();
  const screen = hasScreen() ? getScreen() : null;
  const isLink = $derived(stack != null && value != null);
</script>

<button
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  type="button"
  class={["sn-link", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
  onclick={() => {
    emit(element, onclick, "click", null);
    if (stack == null || value == null) return;
    stack.push(
      value,
      stack instanceof SplitModel && element != null
        ? stack.columnOf(element)
        : (screen?.depth ?? 0),
    );
  }}
>
  <span class="sn-link-content">{@render children?.()}</span>
  {#if isLink}<Glyph name="forward" />{/if}
</button>

<style>
  .sn-link {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    inline-size: 100%;
    text-align: start;
    color: var(--sn-label);
  }

  .sn-link-content {
    flex: 1;
    min-inline-size: 0;
  }

  .sn-link :global(.sn-glyph) {
    color: var(--sn-secondary-label);
    opacity: 0.6;
  }
</style>
