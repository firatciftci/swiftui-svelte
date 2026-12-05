<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Split Columns";

  let column = $state<"sidebar" | "content" | "detail">("sidebar");
  let place = $state<string | null>(null);
  let hasNotes = $state(false);
  let isOpen = $state(false);
</script>

<div class="flex items-center gap-2 w-fit">
  <button testid="set-detail" onclick={() => (column = "detail")}>Detail</button
  >
  <button testid="toggle-notes" onclick={() => (hasNotes = !hasNotes)}
    >Notes</button
  >
</div>
<p testid="columns-state">{column}</p>
<sn-split testid="split" bind:compactcolumn={column}>
  <sn-screen title="Places" testid="sidebar">
    <sn-list>
      <sn-link
        value="paris"
        testid="place-paris"
        onclick={() => (place = "Paris")}>Paris</sn-link
      >
    </sn-list>
  </sn-screen>
  <div class="flex flex-col items-center gap-0.5 w-fit" testid="detail">
    <p testid="place">{place ?? "No place"}</p>
    <button testid="open-sheet" onclick={() => (isOpen = true)}>Open</button>
    {#if isOpen}
      <dialog testid="sheet" bind:open={isOpen}>
        <sn-stack testid="sheet-stack">
          <sn-screen title="Sheet" testid="sheet-root">
            <p testid="sheet-text">Inside the sheet</p>
          </sn-screen>
        </sn-stack>
      </dialog>
    {/if}
  </div>
  {#if hasNotes}
    <sn-screen title="Notes" testid="notes">
      <p>Notes on {place ?? "nothing"}</p>
    </sn-screen>
  {/if}
</sn-split>
