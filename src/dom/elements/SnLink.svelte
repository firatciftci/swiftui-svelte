<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { getStack, hasStack } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import Glyph from "./Glyph.svelte";

  let {
    value,
    onclick,
    testid,
    class: className,
    style,
    children,
    element = $bindable(),
  }: NativeElements["sn-link"] & {
    children?: Snippet;
    element?: HTMLElement;
  } = $props();

  const stack = hasStack() ? getStack() : null;
  const isLink = $derived(stack != null && value != null);
</script>

<button
  bind:this={element}
  type="button"
  class={["sn-link", className]}
  {style}
  data-testid={testid}
  onclick={() => {
    emit(element, onclick, "click", null);
    if (stack != null && value != null) stack.push(value);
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
