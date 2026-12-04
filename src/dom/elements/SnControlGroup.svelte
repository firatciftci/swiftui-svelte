<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";

  const {
    title,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_label,
    sn_this,
    ...rest
  }: NativeElements["sn-control-group"] & {
    children?: Snippet;
    sn_label?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const id = $props.id();
</script>

<div
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-control-group", className]}
  {style}
  {...modifiers.disabled(disabled)}
  role="group"
  aria-label={sn_label == null ? title : undefined}
  aria-labelledby={sn_label == null ? undefined : `${id}-label`}
  data-testid={testid}
>
  {#if sn_label != null}
    <span class="sn-visually-hidden" id="{id}-label">{@render sn_label()}</span>
  {/if}
  {@render children?.()}
</div>

<style>
  .sn-control-group {
    display: inline-flex;
    align-items: stretch;
    align-self: flex-start;
    background: var(--sn-fill);
    border-radius: var(--sn-radius);
    overflow: clip;
  }

  .sn-control-group > :global(:not(.sn-visually-hidden)) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    min-inline-size: 2.75rem;
    padding: 0.4375rem 0.875rem;
    border-radius: 0;
  }

  .sn-control-group
    > :global(:not(.sn-visually-hidden) ~ :not(.sn-visually-hidden)) {
    border-inline-start: 0.5px solid var(--sn-separator);
  }

  .sn-control-group > :global(:focus-visible) {
    outline-offset: -2px;
  }
</style>
