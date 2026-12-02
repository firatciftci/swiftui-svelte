<script lang="ts">
  type Note = { id: number; title: string; body: string };

  const key = "notes";
  const seed: Array<Note> = [
    { id: 0, title: "Groceries", body: "Oats, lemons, rice." },
    { id: 1, title: "Trip ideas", body: "Lisbon in May, maybe Porto." },
    { id: 2, title: "Reading", body: "Finish the Svelte chapter." },
  ];

  function load(): Array<Note> {
    const saved = localStorage.getItem(key);
    return saved == null ? seed : (JSON.parse(saved) as Array<Note>);
  }

  const notes = $state(load());
  let query = $state("");
  let path: Array<string | number> = $state([]);

  const shown = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(needle) ||
        note.body.toLowerCase().includes(needle),
    );
  });
  const open = $derived(notes.find((note) => note.id === path[0]));

  $effect(() => {
    localStorage.setItem(key, JSON.stringify(notes));
  });

  function add(): void {
    const id = Math.max(-1, ...notes.map((note) => note.id)) + 1;
    notes.unshift({ id, title: "", body: "" });
    path = [id];
  }

  function remove(): void {
    const index = notes.findIndex((note) => note.id === path[0]);
    if (index !== -1) notes.splice(index, 1);
    path = [];
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Notes">
    <vstack spacing={0}>
      <hstack spacing={8} padding>
        <input
          type="search"
          testid="notes.search"
          placeholder="Search"
          bind:value={query}
        />
        <button testid="notes.add" onclick={add}>New note</button>
      </hstack>
      <sn-list>
        {#each shown as note, position (note.id)}
          <hstack>
            <p testid="notes.row.{position}.title">
              {note.title === "" ? "Untitled note" : note.title}
            </p>
            <spacer />
            <button
              testid="notes.row.{position}"
              onclick={() => (path = [note.id])}
            >
              Open
            </button>
          </hstack>
        {/each}
      </sn-list>
    </vstack>
  </sn-screen>
  {#if open != null}
    <sn-screen title="Editor" backbuttonhidden>
      <form>
        <input
          testid="notes.title"
          placeholder="Title"
          bind:value={open.title}
        />
        <textarea testid="notes.body" placeholder="Body" bind:value={open.body}
        ></textarea>
        <button testid="notes.done" onclick={() => (path = [])}>Done</button>
        <button testid="notes.delete" role="destructive" onclick={remove}>
          Delete
        </button>
      </form>
    </sn-screen>
  {/if}
</sn-stack>
