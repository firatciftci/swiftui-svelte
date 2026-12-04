<script lang="ts">
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { editModeOf } from "../context.svelte.ts";
  import modifiers from "../modifiers.ts";
  import { strings } from "../strings.ts";

  const {
    testid,
    class: className,
    style,
    disabled,
    sn_this,
    ...rest
  }: NativeElements["sn-edit-button"] & { sn_this?: ThisBinding } = $props();

  const mode = editModeOf();
</script>

<button
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  type="button"
  class={["sn-edit-button", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-active={mode.active ? "" : undefined}
  data-testid={testid}
  onclick={() => (mode.active = !mode.active)}
>
  {mode.active ? strings.done : strings.edit}
</button>

<style>
  .sn-edit-button[data-active] {
    font-weight: 600;
  }
</style>
