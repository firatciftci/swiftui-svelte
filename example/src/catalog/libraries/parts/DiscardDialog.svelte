<script lang="ts">
  import { getPresentation } from "@sveltenative/core/present";
  import DialogCard from "./DialogCard.svelte";

  const presentation = getPresentation();
</script>

<DialogCard title="Discard this draft?" message="You can't undo this.">
  <div class="flex items-center gap-3 w-fit">
    <button variant="bordered" onclick={presentation.close}>Keep editing</button
    >
    <button variant="prominent" role="destructive" onclick={presentation.close}>
      Discard
    </button>
  </div>
</DialogCard>
