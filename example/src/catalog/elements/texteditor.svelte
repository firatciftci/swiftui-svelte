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
  <sectionview header="Notes" footer="{notes.length} characters">
    <texteditor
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
  </sectionview>
  <sectionview>
    <btn onclick={() => (selection = { start: 0, end: 0 })}
      >Move to the start</btn
    >
    <btn onclick={() => (selection = { start: 0, end: notes.length })}
      >Select all</btn
    >
    <btn onclick={sign}>Insert a signature</btn>
  </sectionview>
</formview>
