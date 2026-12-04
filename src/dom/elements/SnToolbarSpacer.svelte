<script lang="ts">
  import type { NativeElements } from "../../elements.ts";

  let {
    variant = "flexible",
    element = $bindable(),
  }: NativeElements["sn-toolbar-spacer"] & { element?: HTMLElement } = $props();
</script>

<span bind:this={element} class="sn-toolbar-spacer" data-variant={variant}
></span>

<style>
  .sn-toolbar-spacer {
    flex: 1;
  }

  .sn-toolbar-spacer[data-variant="fixed"] {
    flex: 0 0 0.5rem;
  }
</style>
