<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { getScreen, hasScreen } from "../context.svelte.ts";
  import modifiers from "../modifiers.ts";

  const {
    placement = "trailing",
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-toolbar"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const screen = hasScreen() ? getScreen() : null;
  const side = $derived.by(() => {
    switch (placement) {
      case "leading":
      case "navigation":
      case "cancellationAction": {
        return "leading";
      }
      case "principal": {
        return "principal";
      }
      case "bottom":
      case "status": {
        return "bottom";
      }
      case "keyboard": {
        return "keyboard";
      }
      default: {
        return "trailing";
      }
    }
  });
</script>

<div
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class="sn-toolbar"
  data-placement={side}
  data-inline={screen == null ? "" : undefined}
  data-after-back={screen?.hasBack === true
    ? screen.isColumnBack
      ? "column"
      : ""
    : undefined}
>
  {@render children?.()}
</div>

<style>
  .sn-toolbar {
    position: absolute;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 1rem;
    block-size: var(--sn-bar-height);
    inset-block-start: 0;
    color: var(--sn-tint);
  }

  .sn-toolbar[data-placement="leading"] {
    inset-inline-start: calc(1rem + var(--sn-bar-inset, 0rem));
  }

  .sn-toolbar[data-placement="leading"][data-after-back] {
    inset-inline-start: 6rem;
  }

  .sn-toolbar[data-placement="principal"] {
    inset-inline: 0;
    justify-content: center;
    margin-inline: auto;
    inline-size: fit-content;
  }

  .sn-toolbar[data-placement="trailing"] {
    inset-inline-end: 1rem;
  }

  .sn-toolbar[data-placement="bottom"] {
    inset: auto 0 0;
    block-size: auto;
    justify-content: space-between;
    padding: 0.625rem 1rem calc(0.625rem + env(safe-area-inset-bottom));
    background: var(--sn-bar);
    border-block-start: 0.5px solid var(--sn-separator);
  }

  .sn-toolbar[data-placement="keyboard"] {
    display: none;
  }

  .sn-toolbar[data-inline] {
    position: static;
    justify-content: flex-end;
    block-size: auto;
    padding: 0.5rem 1rem;
  }
</style>
