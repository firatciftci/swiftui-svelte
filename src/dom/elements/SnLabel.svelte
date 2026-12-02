<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import SnIcon from "./SnIcon.svelte";

  const {
    title,
    symbol,
    variant = "automatic",
    class: className,
    style,
    children,
    sn_icon,
  }: NativeElements["sn-label"] & {
    children?: Snippet;
    sn_icon?: Snippet;
  } = $props();

  const hasIcon = $derived(variant !== "titleOnly");
  const hasTitle = $derived(variant !== "iconOnly");
</script>

<span class={["sn-label", className]} {style}>
  {#if hasIcon}
    {#if sn_icon != null}
      <span class="sn-label-icon" aria-hidden="true">{@render sn_icon()}</span>
    {:else if symbol != null}
      <SnIcon name={symbol} />
    {/if}
  {/if}
  {#if hasTitle}
    <span class="sn-label-title">{title}{@render children?.()}</span>
  {:else if title != null}
    <span class="sn-visually-hidden">{title}</span>
  {/if}
</span>

<style>
  .sn-label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .sn-label :global(.sn-icon) {
    color: var(--sn-tint);
  }
</style>
