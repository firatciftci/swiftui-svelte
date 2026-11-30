<script lang="ts">
  import { getPresentation, present } from "@sveltenative/swiftui/present";
  import PresentedDialog from "./PresentedDialog.svelte";
  import { effects } from "./state.svelte.ts";

  const { name }: { name: string } = $props();
  const presentation = getPresentation();
</script>

{#snippet nested()}
  <PresentedDialog name="{name} inner" />
{/snippet}

<vstack testid={name}>
  <txt>{name}</txt>
  <btn testid="{name} close" onclick={presentation.close}><txt>Close</txt></btn>
  <btn
    testid="{name} lock"
    onclick={() => (presentation.dismissible = !presentation.dismissible)}
    ><txt>Lock</txt></btn
  >
  <btn
    testid="{name} nest"
    onclick={() =>
      present(nested, { onclose: () => effects.push(`${name} inner closed`) })}
    ><txt>Nest</txt></btn
  >
</vstack>
