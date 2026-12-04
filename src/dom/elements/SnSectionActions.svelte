<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import modifiers from "../modifiers.ts";

  const {
    children,
    ...rest
  }: NativeElements["sn-section-actions"] & { children?: Snippet } = $props();
</script>

<div {...modifiers.forwarded(rest)} class="sn-section-actions">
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
