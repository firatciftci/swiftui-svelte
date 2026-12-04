<script lang="ts">
  import { getPresentation } from "@sveltenative/core/present";
  import DialogCard from "./DialogCard.svelte";

  const { ondiscard }: { ondiscard: () => void } = $props();
  const presentation = getPresentation();
</script>

<DialogCard
  title="Discard the new name?"
  message="The list keeps its old name."
>
  <div class="flex flex-col items-center gap-2 w-fit">
    <button variant="bordered" onclick={presentation.close}
      >Keep the new name</button
    >
    <button variant="prominent" role="destructive" onclick={ondiscard}>
      Discard it
    </button>
  </div>
</DialogCard>
