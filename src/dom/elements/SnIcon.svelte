<script lang="ts">
  import type { Snippet } from "svelte";
  import iconOf from "virtual:sveltenative/dom-icons";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { dev } from "../kit-environment.ts";
  import modifiers from "../modifiers.ts";

  const {
    name,
    web,
    label,
    variant,
    size,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
  }: NativeElements["sn-icon"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const requested = $derived(web ?? name);
  const icon = $derived(requested == null ? undefined : iconOf(requested));
  const isFilled = $derived(
    (requested?.endsWith(".fill") ?? false) ||
      (variant?.split(" ").includes("fill") ?? false),
  );
  const fontSize = $derived(size == null ? undefined : `${String(size)}px`);

  $effect(() => {
    if (requested != null && icon == null && dev)
      console.warn(
        `sn-icon: "${requested}" has no web icon. Use an icon from an installed Iconify set, such as lucide:heart.`,
      );
  });
</script>

{#if icon != null}
  <svg
    {@attach bindThis(sn_this)}
    class={["sn-icon", className]}
    {style}
    {...modifiers.disabled(disabled)}
    style:font-size={fontSize}
    viewBox="0 0 {icon[1]} {icon[2]}"
    role={label == null ? undefined : "img"}
    aria-label={label}
    aria-hidden={label == null ? "true" : undefined}
    focusable="false"
    data-filled={isFilled ? "" : undefined}
    data-testid={testid}
  >
    {@html icon[0]}
  </svg>
{:else}
  <span
    {@attach bindThis(sn_this)}
    class={["sn-icon", className]}
    {style}
    {...modifiers.disabled(disabled)}
    style:font-size={fontSize}
    role={label == null ? undefined : "img"}
    aria-label={label}
    aria-hidden={label == null ? "true" : undefined}
    data-testid={testid}>{@render children?.()}</span
  >
{/if}

<style>
  .sn-icon {
    display: inline-block;
    inline-size: 1em;
    block-size: 1em;
    flex: none;
    vertical-align: -0.125em;
  }

  span.sn-icon:not(:empty) {
    display: inline-flex;
    inline-size: auto;
    block-size: auto;
  }

  .sn-icon[data-filled] :global(*) {
    fill: currentColor;
  }
</style>
