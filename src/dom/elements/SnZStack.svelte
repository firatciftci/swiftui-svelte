<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";

  const {
    alignment = "center",
    testid,
    class: className,
    style,
    children,
  }: NativeElements["zstack"] & { children?: Snippet } = $props();
</script>

<div
  class={["sn-zstack", className]}
  data-alignment={alignment}
  data-testid={testid}
  {style}
>
  {@render children?.()}
</div>

<style>
  .sn-zstack {
    display: grid;
    place-items: center;
  }

  .sn-zstack > :global(*) {
    grid-area: 1 / 1;
  }

  .sn-zstack[data-alignment^="top"] {
    align-items: start;
  }

  .sn-zstack[data-alignment^="bottom"] {
    align-items: end;
  }

  .sn-zstack[data-alignment$="eading"] {
    justify-items: start;
  }

  .sn-zstack[data-alignment$="railing"] {
    justify-items: end;
  }
</style>
