<script lang="ts">
  import type { Snippet } from "svelte";
  import icons from "virtual:sveltenative/dom-icons";
  import type { NativeElements } from "../../elements.ts";
  import { dev } from "../kit-environment.ts";

  const {
    name,
    web,
    label,
    variant,
    size,
    testid,
    class: className,
    style,
    children,
  }: NativeElements["sn-icon"] & { children?: Snippet } = $props();

  const requested = $derived(web ?? name);
  const icon = $derived(requested == null ? undefined : icons[requested]);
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
    class={["sn-icon", className]}
    {style}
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
    class={["sn-icon", className]}
    {style}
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
