<script lang="ts">
  import { getPresentation } from "@sveltenative/swiftui/present";
  import DialogCard from "./DialogCard.svelte";

  const presentation = getPresentation();
</script>

<DialogCard title="Discard this draft?" message="You can't undo this.">
  <hstack spacing={12}>
    <btn variant="bordered" onclick={presentation.close}>Keep editing</btn>
    <btn variant="prominent" role="destructive" onclick={presentation.close}>
      Discard
    </btn>
  </hstack>
</DialogCard>
