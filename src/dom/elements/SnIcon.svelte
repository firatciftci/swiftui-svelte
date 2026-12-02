<script lang="ts">
  import icons from "virtual:sveltenative/icons";
  import type { NativeElements } from "../../elements.ts";

  const {
    name,
    label,
    variant,
    class: className,
    style,
  }: NativeElements["sn-icon"] = $props();

  const icon = $derived(icons[name] ?? icons[name.replace(/\.fill$/, "")]);
  const isFilled = $derived(
    name.endsWith(".fill") || (variant?.split(" ").includes("fill") ?? false),
  );

  $effect(() => {
    if (icon == null && import.meta.env.DEV)
      console.warn(
        `sn-icon: there's no web icon for "${name}". Install the Iconify set it comes from, such as @iconify-json/lucide, or map the name in svelteNativeWeb({ icons: { aliases } }).`,
      );
  });
</script>

{#if icon != null}
  <svg
    class={["sn-icon", className]}
    {style}
    viewBox="0 0 {icon[1]} {icon[2]}"
    role={label == null ? undefined : "img"}
    aria-label={label}
    aria-hidden={label == null ? "true" : undefined}
    focusable="false"
    data-filled={isFilled ? "" : undefined}
  >
    {@html icon[0]}
  </svg>
{:else}
  <span
    class={["sn-icon", className]}
    {style}
    role={label == null ? undefined : "img"}
    aria-label={label}
    aria-hidden={label == null ? "true" : undefined}
  ></span>
{/if}

<style>
  .sn-icon {
    display: inline-block;
    inline-size: 1em;
    block-size: 1em;
    flex: none;
    vertical-align: -0.125em;
  }

  .sn-icon[data-filled] :global(*) {
    fill: currentColor;
  }
</style>
