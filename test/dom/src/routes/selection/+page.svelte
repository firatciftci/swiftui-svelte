<script lang="ts">
  import type { TextRange } from "@sveltenative/core";

  let notes = $state("Hello world");
  let selection = $state<TextRange>({ start: 0, end: 0 });
</script>

<textarea testid="notes" aria-label="Notes" bind:value={notes} bind:selection
></textarea>
<p testid="range">{selection.start}-{selection.end}</p>
<button
  testid="select-world"
  onclick={() => (selection = { start: 6, end: 11 })}>Select world</button
>
<p class="hairline label-color" testid="hairline">Hairline</p>
