<script lang="ts">
  const { title = "Fruit" }: { title?: string } = $props();
</script>

{#snippet heading(text: string)}
  <hstack
    ><sn-icon name="sf:leaf" />
    <p>{text}</p></hstack
  >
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
<p>
  Badge
  <overlay alignment="topTrailing"><sn-icon name="sf:circle.fill" /></overlay>
  <background><zstack /></background>
</p>
