<script lang="ts">
  let books = $state(["The Iliad", "The Odyssey", "The Aeneid"]);
  let editing = $state(false);
</script>

<div class="flex flex-col items-center gap-0 size-full">
  <p testid="edit-status" padding font="footnote" color="secondary">
    {editing ? "Editing" : "Not editing"}
  </p>
  <sn-list
    class="flex-1 self-stretch"
    bind:editing
    ondelete={({ detail: indices }) =>
      (books = books.filter((_, index) => !indices.includes(index)))}
  >
    {#each books as book (book)}
      <p>{book}</p>
    {/each}
  </sn-list>
</div>
<sn-toolbar>
  <sn-edit-button />
</sn-toolbar>
