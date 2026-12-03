<script lang="ts">
  let note = $state("");
</script>

<sn-list rowspacing={8}>
  <sn-section header="Fruits" footer="In season this week.">
    <p>Apples</p>
    <p>Pears</p>
  </sn-section>
  <sn-section>
    <header>
      <sn-label title="Vegetables" icon="sf:carrot"></sn-label>
    </header>
    <p>Carrots</p>
  </sn-section>
  <sn-section>
    <input placeholder="Note" bind:value={note} />
    {#if note !== ""}
      <footer>
        <p>{note.length} characters</p>
      </footer>
    {/if}
  </sn-section>
</sn-list>
