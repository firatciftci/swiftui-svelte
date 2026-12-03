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
  <p>{name}</p>
  <button testid="{name} close" onclick={presentation.close}
    ><p>Close</p></button
  >
  <button
    testid="{name} lock"
    onclick={() => (presentation.dismissible = !presentation.dismissible)}
    ><p>Lock</p></button
  >
  <button
    testid="{name} nest"
    onclick={() =>
      present(nested, { onclose: () => effects.push(`${name} inner closed`) })}
    ><p>Nest</p></button
  >
</vstack>
