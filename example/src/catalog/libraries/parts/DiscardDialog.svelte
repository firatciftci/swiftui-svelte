<script lang="ts">
  import { getPresentation } from "@sveltenative/swiftui/present";
  import DialogCard from "./DialogCard.svelte";

  const presentation = getPresentation();
</script>

<DialogCard title="Discard this draft?" message="You can't undo this.">
  <hstack spacing={12}>
    <button variant="bordered" onclick={presentation.close}>Keep editing</button
    >
    <button variant="prominent" role="destructive" onclick={presentation.close}>
      Discard
    </button>
  </hstack>
</DialogCard>
