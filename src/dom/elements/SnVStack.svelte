<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";

  const {
    spacing,
    alignment = "center",
    testid,
    class: className,
    style,
    children,
  }: NativeElements["vstack"] & { children?: Snippet } = $props();
</script>

<div
  class={["sn-vstack", className]}
  style:gap={spacing == null ? undefined : `${String(spacing)}px`}
  data-alignment={alignment}
  data-testid={testid}
  {style}
>
  {@render children?.()}
</div>

<style>
  .sn-vstack {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }

  .sn-vstack[data-alignment="leading"] {
    align-items: flex-start;
  }

  .sn-vstack[data-alignment="trailing"] {
    align-items: flex-end;
  }
</style>
