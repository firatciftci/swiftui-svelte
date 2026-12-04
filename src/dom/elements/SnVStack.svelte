<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import modifiers from "../modifiers.ts";

  const {
    spacing,
    alignment = "center",
    testid,
    class: className,
    style,
    disabled,
    children,
    ...rest
  }: NativeElements["vstack"] & { children?: Snippet } = $props();
</script>

<div
  {...modifiers.forwarded(rest)}
  class={["sn-vstack", className]}
  style:gap={spacing == null ? undefined : `${String(spacing)}px`}
  data-alignment={alignment}
  data-testid={testid}
  {style}
  {...modifiers.disabled(disabled)}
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
