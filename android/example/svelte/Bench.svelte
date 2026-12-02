<script lang="ts">
  const ROWS = 1000;

  type Row = { id: number; label: string; isDone: boolean };

  let rows = $state<Array<Row>>([]);
  let status = $state("idle");
  let nextId = 1;

  function makeRows(count: number): Array<Row> {
    const created: Array<Row> = [];
    for (let index = 0; index < count; index++) {
      const id = nextId++;
      created.push({ id, label: `Row ${id}`, isDone: id % 3 === 0 });
    }
    return created;
  }

  function run(name: string, change: () => Array<Row>) {
    rows = change();
    status = name;
  }
</script>

<vstack alignment="leading" class="gap-2 p-4">
  <txt>{status}, {rows.length} rows</txt>
  <hstack class="gap-2">
    <btn variant="bordered" onclick={() => run("create", () => makeRows(ROWS))}
      >Create</btn
    >
    <btn
      variant="bordered"
      onclick={() =>
        run("update", () =>
          rows.map((row) => ({ ...row, label: `${row.label}!` })),
        )}>Update</btn
    >
    <btn
      variant="bordered"
      onclick={() =>
        run("toggle", () =>
          rows.map((row) => ({ ...row, isDone: !row.isDone })),
        )}>Toggle</btn
    >
  </hstack>
  <hstack class="gap-2">
    <btn
      variant="bordered"
      onclick={() => run("reverse", () => [...rows].reverse())}>Reverse</btn
    >
    <btn variant="bordered" onclick={() => run("clear", () => [])}>Clear</btn>
  </hstack>
  <list>
    {#each rows as row (row.id)}
      <hstack>
        <txt>{row.label}</txt>
        <spacer></spacer>
        <toggle checked={row.isDone}></toggle>
      </hstack>
    {/each}
  </list>
</vstack>
