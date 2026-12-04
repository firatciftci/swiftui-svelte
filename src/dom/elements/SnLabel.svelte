<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import SnIcon from "./SnIcon.svelte";

  let {
    title,
    icon,
    variant = "automatic",
    testid,
    class: className,
    style,
    children,
    sn_icon,
    element = $bindable(),
  }: NativeElements["sn-label"] & {
    children?: Snippet;
    sn_icon?: Snippet;
    element?: HTMLElement;
  } = $props();

  const hasIcon = $derived(
    variant !== "titleOnly" && (sn_icon != null || icon != null),
  );
  const hasTitle = $derived(variant !== "iconOnly");
</script>

<span
  bind:this={element}
  class={["sn-label", className]}
  {style}
  data-testid={testid}
>
  {#if hasIcon}
    <span class="sn-label-icon" aria-hidden="true">
      {#if sn_icon != null}{@render sn_icon()}{:else}<SnIcon name={icon} />{/if}
    </span>
  {/if}
  <span class={{ "sn-visually-hidden": !hasTitle }}
    >{title}{@render children?.()}</span
  >
</span>

<style>
  .sn-label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .sn-label-icon {
    display: inline-flex;
    color: var(--sn-tint);
  }
</style>
