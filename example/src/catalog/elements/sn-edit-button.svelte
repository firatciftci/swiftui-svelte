<script lang="ts">
  let books = $state(["The Iliad", "The Odyssey", "The Aeneid"]);
  let editing = $state(false);
</script>

<vstack spacing={0}>
  <txt testid="edit-status" padding font="footnote" color="secondary"
    >{editing ? "Editing" : "Not editing"}</txt
  >
  <sn-list
    bind:editing
    ondelete={(indices) =>
      (books = books.filter((_, index) => !indices.includes(index)))}
  >
    {#each books as book (book)}
      <txt>{book}</txt>
    {/each}
  </sn-list>
</vstack>
<sn-toolbar>
  <sn-edit-button />
</sn-toolbar>
