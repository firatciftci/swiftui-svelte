<script lang="ts">
  import { untrack } from "svelte";
  import { editModeOf } from "../context.svelte.ts";
  import { isSet } from "../modifiers.ts";

  const { editing }: { editing: unknown } = $props();

  const requested = untrack(() => editing);
  if (requested != null) editModeOf().active = isSet(requested);
</script>
