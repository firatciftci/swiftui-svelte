<script lang="ts">
  import { getPresentation, present } from "@sveltenative/swiftui/present";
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
  <textfield
    testid="rename-field"
    placeholder="Name"
    donelabel="Done"
    variant="roundedBorder"
    bind:value={name}
  ></textfield>
  <hstack spacing={12}>
    <button variant="bordered" onclick={() => present(confirm)}>Cancel</button>
    <button variant="prominent" onclick={presentation.close}>Save</button>
  </hstack>
</DialogCard>
