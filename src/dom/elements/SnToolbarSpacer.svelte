<script lang="ts">
  import type { NativeElements } from "../../elements.ts";

  const { variant = "flexible" }: NativeElements["sn-toolbar-spacer"] =
    $props();
</script>

<span class="sn-toolbar-spacer" data-variant={variant}></span>

<style>
  .sn-toolbar-spacer {
    flex: 1;
  }

  .sn-toolbar-spacer[data-variant="fixed"] {
    flex: 0 0 0.5rem;
  }
</style>
