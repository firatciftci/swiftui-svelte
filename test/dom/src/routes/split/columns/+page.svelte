<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Split Columns";

  let column = $state<"sidebar" | "content" | "detail">("sidebar");
  let place = $state<string | null>(null);
  let hasNotes = $state(false);
  let isOpen = $state(false);
</script>

<hstack spacing={8}>
  <button testid="set-detail" onclick={() => (column = "detail")}>Detail</button
  >
  <button testid="toggle-notes" onclick={() => (hasNotes = !hasNotes)}
    >Notes</button
  >
</hstack>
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
  <vstack testid="detail">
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
  </vstack>
  {#if hasNotes}
    <sn-screen title="Notes" testid="notes">
      <p>Notes on {place ?? "nothing"}</p>
    </sn-screen>
  {/if}
</sn-split>
