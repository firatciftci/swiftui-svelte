<script lang="ts">
  import { forms } from "./events.ts";

  const { cases }: { cases: Array<{ attributes: Record<string, unknown> }> } =
    $props();
</script>

<form
  testid="cases"
  onsubmit={(event) => {
    event.preventDefault();
    forms.push(event.currentTarget);
  }}
>
  {#each cases as { attributes }, index (index)}
    <input {...attributes} />
  {/each}
  <input name="size" type="radio" value="s" required />
  <input name="size" type="radio" value="m" checked />
  <input name="tone" type="radio" value="warm" required />
</form>
