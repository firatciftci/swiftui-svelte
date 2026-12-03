<script lang="ts">
  import { getPresentation } from "@sveltenative/swiftui/present";
  import DialogCard from "./DialogCard.svelte";

  const { ondiscard }: { ondiscard: () => void } = $props();
  const presentation = getPresentation();
</script>

<DialogCard
  title="Discard the new name?"
  message="The list keeps its old name."
>
  <vstack spacing={8}>
    <button variant="bordered" onclick={presentation.close}
      >Keep the new name</button
    >
    <button variant="prominent" role="destructive" onclick={ondiscard}>
      Discard it
    </button>
  </vstack>
</DialogCard>
