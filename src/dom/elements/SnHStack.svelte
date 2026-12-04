<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";

  const {
    spacing,
    alignment = "center",
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["hstack"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();
</script>

<div
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-hstack", className]}
  style:gap={spacing == null ? undefined : `${String(spacing)}px`}
  data-alignment={alignment}
  data-testid={testid}
  {style}
  {...modifiers.disabled(disabled)}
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
