<script lang="ts">
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";

  const {
    variant = "flexible",
    sn_this,
    ...rest
  }: NativeElements["sn-toolbar-spacer"] & { sn_this?: ThisBinding } = $props();
</script>

<span
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class="sn-toolbar-spacer"
  data-variant={variant}
></span>

<style>
  .sn-toolbar-spacer {
    flex: 1;
  }

  .sn-toolbar-spacer[data-variant="fixed"] {
    flex: 0 0 0.5rem;
  }
</style>
