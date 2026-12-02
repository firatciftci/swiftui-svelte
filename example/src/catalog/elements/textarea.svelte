<script lang="ts">
  import type { TextRange } from "@sveltenative/swiftui";

  let notes = $state("");
  let selection = $state<TextRange>({ start: 0, end: 0 });

  function sign() {
    const signature = "Ada";
    notes =
      notes.slice(0, selection.start) + signature + notes.slice(selection.end);
    const end = selection.start + signature.length;
    selection = { start: end, end };
  }
</script>

<formview>
  <sn-section header="Notes" footer="{notes.length} characters">
    <textarea
      testid="notes"
      a11ylabel="Notes"
      bind:value={notes}
      bind:selection
      height={160}
    />
    <txt testid="notes-selection" color="secondary">
      {selection.start === selection.end
        ? `Cursor at ${selection.start}`
        : `Selected ${selection.start} to ${selection.end}`}
    </txt>
  </sn-section>
  <sn-section>
    <button onclick={() => (selection = { start: 0, end: 0 })}
      >Move to the start</button
    >
    <button onclick={() => (selection = { start: 0, end: notes.length })}
      >Select all</button
    >
    <button onclick={sign}>Insert a signature</button>
  </sn-section>
</formview>
