<script lang="ts">
  import { present, Presenter } from "@sveltenative/swiftui/present";
  import PresentedDialog from "./PresentedDialog.svelte";
  import { effects } from "./state.svelte.ts";

  const { dismissible = true }: { dismissible?: boolean } = $props();
</script>

{#snippet dialog()}
  <PresentedDialog name="first" />
{/snippet}

<zstack>
  <button
    testid="open"
    onclick={() =>
      present(dialog, {
        dismissible,
        onclose: () => effects.push("first closed"),
      })}><txt>Open</txt></button
  >
  <Presenter />
</zstack>
