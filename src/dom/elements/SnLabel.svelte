<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import images from "../images.ts";
  import modifiers from "../modifiers.ts";
  import SnIcon from "./SnIcon.svelte";

  const {
    title,
    icon,
    src,
    variant = "automatic",
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_icon,
    sn_this,
    ...rest
  }: NativeElements["sn-label"] & {
    children?: Snippet;
    sn_icon?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const asset = $derived(images.asset(src));
  const hasIcon = $derived(
    variant !== "titleOnly" &&
      (sn_icon != null || icon != null || asset != null),
  );
  const hasTitle = $derived(variant !== "iconOnly");
</script>

<span
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-label", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
>
  {#if hasIcon}
    <span class="sn-label-icon" aria-hidden="true">
      {#if sn_icon != null}{@render sn_icon()}{:else if icon != null}<SnIcon
          name={icon}
        />{:else}<img
          src={images.src(asset)}
          srcset={images.srcset(asset)}
          data-sn-missing={images.missing(asset)}
          alt=""
        />{/if}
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
