<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";
  import SnIcon from "./SnIcon.svelte";

  const {
    title,
    icon,
    variant = "automatic",
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_icon,
    sn_this,
  }: NativeElements["sn-label"] & {
    children?: Snippet;
    sn_icon?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const hasIcon = $derived(
    variant !== "titleOnly" && (sn_icon != null || icon != null),
  );
  const hasTitle = $derived(variant !== "iconOnly");
</script>

<span
  {@attach bindThis(sn_this)}
  class={["sn-label", className]}
  {style}
  {...modifiers.disabled(disabled)}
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
