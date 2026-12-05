<script lang="ts">
  import { getPresentation, present } from "@sveltenative/core/present";
  import CancelRenameDialog from "./CancelRenameDialog.svelte";
  import DialogCard from "./DialogCard.svelte";

  const presentation = getPresentation();
  let name = $state("");
</script>

{#snippet confirm()}
  <CancelRenameDialog ondiscard={presentation.close} />
{/snippet}

<DialogCard
  title="Rename the list"
  message="Tapping outside doesn't close this dialog."
>
  <input
    class="w-full"
    testid="rename-field"
    placeholder="Name"
    donelabel="Done"
    variant="roundedBorder"
    bind:value={name}
  />
  <div class="flex items-center gap-3 w-fit">
    <button variant="bordered" onclick={() => present(confirm)}>Cancel</button>
    <button variant="prominent" onclick={presentation.close}>Save</button>
  </div>
</DialogCard>
