<script lang="ts">
  import { move } from "@sveltenative/core";
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Editing";

  let books = $state(["Iliad", "Odyssey", "Aeneid", "Argonautica"]);
  let poems = $state(["Ode", "Elegy"]);
  let editing = $state(false);
  const events: Array<string> = $state([]);
</script>

<sn-toolbar>
  <sn-edit-button testid="edit" />
</sn-toolbar>
<div class="flex items-center gap-2 w-fit">
  <button testid="toggle" onclick={() => (editing = !editing)}>Toggle</button>
  <button
    testid="add-book"
    onclick={() => books.push(`Book ${String(books.length + 1)}`)}>Add</button
  >
  <button testid="remove-first" onclick={() => books.shift()}>Shift</button>
  <sn-edit-button testid="locked-edit" disabled />
</div>
<p testid="status">{editing ? "Editing" : "Not editing"}</p>
<p testid="events">{events.join(",")}</p>
<sn-list
  testid="books"
  bind:editing
  ondelete={({ detail: indices }) => {
    events.push(`delete ${indices.join(" ")}`);
    books = books.filter((_, index) => !indices.includes(index));
  }}
  onmove={({ detail: { from, to } }) => {
    events.push(`move ${from.join(" ")} ${String(to)}`);
    move(books, from, to);
  }}
>
  {#each books as book (book)}
    <p>{book}</p>
  {/each}
</sn-list>
<sn-list
  testid="poems"
  oneditingchange={({ detail }) => events.push(`poems ${String(detail)}`)}
>
  <sn-section
    header="Poems"
    ondelete={({ detail: indices }) => {
      events.push(`poem delete ${indices.join(" ")}`);
      poems = poems.filter((_, index) => !indices.includes(index));
    }}
  >
    {#each poems as poem (poem)}
      <p>{poem}</p>
    {/each}
    <sn-section-actions>
      <button onclick={() => poems.push(`Poem ${String(poems.length + 1)}`)}
        >Add a poem</button
      >
    </sn-section-actions>
  </sn-section>
</sn-list>
