<script lang="ts">
  const { title = "Fruit" }: { title?: string } = $props();
</script>

{#snippet heading(text: string)}
  <div class="flex items-center gap-2 w-fit">
    <sn-icon name="sf:leaf" />
    <p>{text}</p>
  </div>
{/snippet}

<sn-section>
  <header>{@render heading(title)}</header>
  <p>Apple</p>
  <footer><p>Seasonal</p></footer>
</sn-section>
<select value="a">
  <label>{@render heading("Pick one")}</label>
  <option value="a">A</option>
</select>
