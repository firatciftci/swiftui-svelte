<script lang="ts">
  const { title = "Fruit" }: { title?: string } = $props();
</script>

{#snippet heading(text: string)}
  <hstack><sn-icon name="sf:leaf" /><txt>{text}</txt></hstack>
{/snippet}

<sn-section>
  <header>{@render heading(title)}</header>
  <txt>Apple</txt>
  <footer><txt>Seasonal</txt></footer>
</sn-section>
<picker value="a">
  <label>{@render heading("Pick one")}</label>
  <choice value="a">A</choice>
</picker>
<txt>
  Badge
  <overlay alignment="topTrailing"><sn-icon name="sf:circle.fill" /></overlay>
  <background><zstack /></background>
</txt>
