<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";

  const {
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-section-actions"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();
</script>

<div
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class="sn-section-actions"
>
  {@render children?.()}
</div>

<style>
  .sn-section-actions {
    display: flex;
    flex-direction: column;
  }

  .sn-section-actions > :global(*) {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    inline-size: 100%;
    padding: 0.6875rem 1rem;
    text-align: start;
  }

  .sn-section-actions > :global(* + *) {
    border-block-start: 0.5px solid var(--sn-separator);
  }
</style>
