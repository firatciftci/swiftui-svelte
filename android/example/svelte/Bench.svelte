<script lang="ts">
  import { flushSync } from "svelte";

  const ROWS = 1000;

  type Row = { id: number; label: string; done: boolean };

  let rows = $state<Array<Row>>([]);
  let status = $state("idle");
  let nextId = 1;

  function makeRows(count: number): Array<Row> {
    const created: Array<Row> = [];
    for (let index = 0; index < count; index++) {
      const id = nextId++;
      created.push({ id, label: `Row ${id}`, done: id % 3 === 0 });
    }
    return created;
  }

  function measure(name: string, change: () => void) {
    status = name;
    const start = performance.now();
    flushSync(change);
    const elapsed = performance.now() - start;
    requestAnimationFrame(() => {
      console.log(
        `BENCH ${name} svelte=${elapsed.toFixed(1)}ms frame=${(performance.now() - start).toFixed(1)}ms`,
      );
    });
  }
</script>

<div class="flex flex-col gap-2 p-4">
  <p>{status}, {rows.length} rows</p>
  <div class="flex flex-row gap-2">
    <button
      class="rounded-lg border p-2"
      onclick={() => measure("create", () => (rows = makeRows(ROWS)))}
      >Create</button
    >
    <button
      class="rounded-lg border p-2"
      onclick={() =>
        measure(
          "update",
          () =>
            (rows = rows.map((row) => ({ ...row, label: `${row.label}!` }))),
        )}>Update</button
    >
    <button
      class="rounded-lg border p-2"
      onclick={() =>
        measure(
          "toggle",
          () => (rows = rows.map((row) => ({ ...row, done: !row.done }))),
        )}>Toggle</button
    >
    <button
      class="rounded-lg border p-2"
      onclick={() => measure("reverse", () => (rows = [...rows].reverse()))}
      >Reverse</button
    >
  </div>
  <sn-list>
    {#each rows as row (row.id)}
      <div class="flex flex-row items-center p-3">
        <p>{row.label}</p>
        <div class="flex-1"></div>
        <input type="checkbox" switch checked={row.done} />
      </div>
    {/each}
  </sn-list>
</div>
