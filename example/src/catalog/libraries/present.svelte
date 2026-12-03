<script lang="ts">
  import { present, Presenter } from "@sveltenative/swiftui/present";
  import DiscardDialog from "./parts/DiscardDialog.svelte";
  import RenameDialog from "./parts/RenameDialog.svelte";

  let status = $state("No dialog has closed yet.");
</script>

{#snippet discard()}
  <DiscardDialog />
{/snippet}

{#snippet rename()}
  <RenameDialog />
{/snippet}

<div class="relative size-full">
  <div class="overflow-y-auto">
    <vstack spacing={12} padding>
      <button
        variant="bordered"
        onclick={() =>
          present(discard, {
            onclose: () => (status = "The discard dialog closed."),
          })}
      >
        Discard the draft
      </button>
      <button
        variant="bordered"
        onclick={() =>
          present(rename, {
            dismissible: false,
            onclose: () => (status = "The rename dialog closed."),
          })}
      >
        Rename the list
      </button>
      <p testid="present-status">{status}</p>
      <p font="footnote" color="secondary">
        A dialog opened with present() closes when you tap outside it, unless it
        isn't dismissible. Its onclose runs after it has faded out.
      </p>
    </vstack>
  </div>
  <Presenter />
</div>
