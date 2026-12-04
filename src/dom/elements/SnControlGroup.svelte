<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import modifiers from "../modifiers.ts";

  const {
    title,
    testid,
    class: className,
    style,
    disabled,
    children,
    label,
    ...rest
  }: NativeElements["sn-control-group"] & {
    children?: Snippet;
    label?: Snippet;
  } = $props();

  const id = $props.id();
</script>

<div
  {...modifiers.forwarded(rest)}
  class={["sn-control-group", className]}
  {style}
  {...modifiers.disabled(disabled)}
  role="group"
  aria-label={label == null ? title : undefined}
  aria-labelledby={label == null ? undefined : `${id}-label`}
  data-testid={testid}
>
  {#if label != null}
    <span class="sn-visually-hidden" id="{id}-label">{@render label()}</span>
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
