<script lang="ts">
  const stored = localStorage.getItem("notes");
  const initial: Array<{ id: number; title: string; body: string }> =
    stored == null
      ? [
          { id: 0, title: "Groceries", body: "Oats, lemons, rice." },
          { id: 1, title: "Trip ideas", body: "Lisbon in May, maybe Porto." },
          { id: 2, title: "Reading", body: "Finish the Svelte chapter." },
        ]
      : JSON.parse(stored);

  const notes = $state(initial);
  let query = $state("");
  let path: Array<string | number> = $state([]);

  const visible = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(needle) ||
        note.body.toLowerCase().includes(needle),
    );
  });
  const open = $derived(
    path.length > 0 ? notes.find((note) => note.id === path[0]) : undefined,
  );

  $effect(() => {
    localStorage.setItem("notes", JSON.stringify(notes));
  });

  function add(): void {
    let id = 0;
    for (const note of notes) id = Math.max(id, note.id + 1);
    notes.unshift({ id, title: "", body: "" });
    path = [id];
  }

  function remove(id: number): void {
    notes.splice(
      notes.findIndex((note) => note.id === id),
      1,
    );
    path = [];
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Notes">
    <sn-list>
      <input
        type="search"
        testid="notes.search"
        placeholder="Search notes"
        autocapitalize="none"
        autocorrect="off"
        bind:value={query}
      />
      <button testid="notes.add" variant="prominent" onclick={add}>
        New note
      </button>
      {#each visible as note, position (note.id)}
        <div
          style="display: flex; align-items: center; gap: 12px; width: fit-content"
        >
          <p testid="notes.row.{position}.title">
            {note.title === "" ? "Untitled note" : note.title}
          </p>
          <button
            testid="notes.row.{position}"
            onclick={() => (path = [note.id])}
          >
            Open
          </button>
        </div>
      {/each}
    </sn-list>
  </sn-screen>
  {#if open != null}
    <sn-screen title="Note" backbuttonhidden>
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 12px; width: 100%; height: 100%; padding: 16px"
      >
        <input
          style="align-self: stretch"
          testid="notes.title"
          placeholder="Title"
          bind:value={open.title}
        />
        <textarea
          style="flex: 1 1 0%; align-self: stretch"
          testid="notes.body"
          placeholder="Body"
          bind:value={open.body}></textarea>
        <div
          style="display: flex; align-items: center; gap: 12px; width: fit-content"
        >
          <button testid="notes.delete" onclick={() => remove(open.id)}>
            Delete
          </button>
          <button
            testid="notes.done"
            variant="prominent"
            onclick={() => (path = [])}
          >
            Done
          </button>
        </div>
      </div>
    </sn-screen>
  {/if}
</sn-stack>
