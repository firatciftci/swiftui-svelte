<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";

  const {
    lines,
    alignment,
    underline,
    strikethrough,
    href,
    class: className,
    style,
    children,
  }: NativeElements["txt"] & { children?: Snippet } = $props();
</script>

{#if href != null}
  <a class={["sn-txt", className]} {href} {style}>{@render children?.()}</a>
{:else}
  <span
    class={["sn-txt", className]}
    style:-webkit-line-clamp={lines}
    style:text-align={alignment === "leading"
      ? "start"
      : alignment === "trailing"
        ? "end"
        : alignment}
    style:text-decoration-line={[
      underline === true ? "underline" : "",
      strikethrough === true ? "line-through" : "",
    ]
      .join(" ")
      .trim() || undefined}
    data-clamped={lines == null ? undefined : ""}
    {style}>{@render children?.()}</span
  >
{/if}

<style>
  .sn-txt[data-clamped] {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
</style>
