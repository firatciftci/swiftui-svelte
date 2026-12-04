<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";

  let {
    spacing,
    alignment = "center",
    testid,
    class: className,
    style,
    children,
    element = $bindable(),
  }: NativeElements["hstack"] & {
    children?: Snippet;
    element?: HTMLElement;
  } = $props();
</script>

<div
  bind:this={element}
  class={["sn-hstack", className]}
  style:gap={spacing == null ? undefined : `${String(spacing)}px`}
  data-alignment={alignment}
  data-testid={testid}
  {style}
>
  {@render children?.()}
</div>

<style>
  .sn-hstack {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .sn-hstack[data-alignment="top"] {
    align-items: flex-start;
  }

  .sn-hstack[data-alignment="bottom"] {
    align-items: flex-end;
  }

  .sn-hstack[data-alignment="firstTextBaseline"],
  .sn-hstack[data-alignment="lastTextBaseline"] {
    align-items: baseline;
  }
</style>
