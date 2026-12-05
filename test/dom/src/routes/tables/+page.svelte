<script lang="ts">
  import type { TableSort } from "@sveltenative/core";
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Tables";

  let files = $state([
    { name: "Budget.numbers", kind: "Spreadsheet", size: 48 },
    { name: "Notes.txt", kind: "Text", size: 2 },
    { name: "Trip.key", kind: "Presentation", size: 1200 },
  ]);
  let selected = $state<string | number | null>(null);
  let sort = $state<TableSort | null>({ column: "name", order: "forward" });
  const events: Array<string> = $state([]);

  const sorted = $derived.by(() => {
    const direction = sort?.order === "reverse" ? -1 : 1;
    return files.toSorted((a, b) =>
      sort?.column === "size"
        ? (a.size - b.size) * direction
        : a.name.localeCompare(b.name) * direction,
    );
  });

  let picked = $state<Array<string | number>>([]);
  let isSizeShown = $state(true);
  let columnSort = $state<TableSort | null>(null);
  let headings = $state(["Alpha", "Beta", "Gamma"]);
  let headingSort = $state<TableSort | null>(null);
  const tasks = ["Draft", "Review", "Book", "Ship", "Rest"];

  const hostile: Array<unknown> = [
    "100px; background: red",
    { min: "1px; color: red", ideal: "calc(1px)" },
    { max: "url(x)" },
    Number.NaN,
    Number.POSITIVE_INFINITY,
    [80],
    { ideal: "expression(alert(1))" },
  ];
</script>

<div class="flex flex-col items-start gap-4">
  <sn-table
    testid="files"
    bind:selection={selected}
    bind:sort
    onsortchange={({ detail }) =>
      events.push(`sort ${String(detail.column)} ${detail.order}`)}
    onselectionchange={({ detail }) => events.push(`select ${String(detail)}`)}
  >
    <sn-table-column id="name" title="Name" width={{ min: 160 }} />
    <sn-table-column id="kind" title="Kind" />
    <sn-table-column id="size" title="Size" width={80} />
    {#each sorted as file (file.name)}
      <sn-table-row tag={file.name}>
        <span>{file.name}</span>
        <span>{file.kind}</span>
        <span>{file.size} KB</span>
      </sn-table-row>
    {/each}
  </sn-table>
  <p testid="files-status">
    Selected: {selected ?? "nothing"}, sort: {sort?.column ?? "none"}
    {sort?.order ?? ""}, first: {sorted[0]?.name}
  </p>
  <p testid="files-events">{events.join("; ")}</p>
  <div class="flex items-center gap-2 w-fit">
    <button
      testid="add-file"
      type="button"
      onclick={() => files.push({ name: "Atlas.pdf", kind: "PDF", size: 500 })}
      >Add</button
    >
    <button
      testid="remove-file"
      type="button"
      onclick={() =>
        (files = files.filter((file) => file.name !== "Atlas.pdf"))}
      >Remove</button
    >
    <button
      testid="remove-budget"
      type="button"
      onclick={() =>
        (files = files.filter((file) => file.name !== "Budget.numbers"))}
      >Remove budget</button
    >
    <button
      testid="sort-size"
      type="button"
      onclick={() => (sort = { column: "size", order: "reverse" })}
      >Sort by size</button
    >
    <button
      testid="select-trip"
      type="button"
      onclick={() => (selected = "Trip.key")}>Select trip</button
    >
  </div>

  <sn-table testid="tasks" multiple bind:selection={picked}>
    <sn-table-column title="Task" />
    <sn-table-column title="Owner" />
    {#each tasks as task, index (task)}
      <sn-table-row tag={task}>
        <span>{task}</span>
        <span>Owner {index}</span>
      </sn-table-row>
    {/each}
  </sn-table>
  <p testid="tasks-status">Picked: {picked.join(", ") || "nothing"}</p>
  <button testid="pick-ship" type="button" onclick={() => (picked = ["Ship"])}
    >Pick ship</button
  >

  <sn-table testid="cities">
    <sn-table-column title="City" width={{ min: 120, ideal: 200 }} />
    <sn-table-column title="Country" />
    <sn-table-column title="Population" width={{ max: 90 }} />
    {#each [["Tokyo", "Japan", "37.1M"], ["Delhi", "India", "33.8M"]] as [city, country, population] (city)}
      <sn-table-row>
        <span>{city}</span>
        <span>{country}</span>
        <span>{population}</span>
      </sn-table-row>
    {/each}
  </sn-table>

  <sn-table testid="hostile">
    {#each hostile as width, index (index)}
      <sn-table-column title="Column {index}" width={width as number} />
    {/each}
    <sn-table-row>
      {#each hostile as _, index (index)}
        <span>Cell {index}</span>
      {/each}
    </sn-table-row>
  </sn-table>

  <sn-table testid="columns" bind:sort={columnSort}>
    <sn-table-column title="Name" />
    {#if isSizeShown}
      <sn-table-column title="Size" />
    {/if}
    <sn-table-column title="Kind" />
    <sn-table-row tag="notes">
      <span>Notes.txt</span>
      {#if isSizeShown}
        <span>2 KB</span>
      {/if}
      <span>Text</span>
    </sn-table-row>
  </sn-table>
  <p testid="columns-sort">
    {columnSort == null
      ? "none"
      : `${String(columnSort.column)} ${columnSort.order}`}
  </p>
  <button
    testid="toggle-size"
    type="button"
    onclick={() => (isSizeShown = !isSizeShown)}>Toggle size</button
  >

  <sn-table testid="reordered" bind:sort={headingSort}>
    {#each headings as heading (heading)}
      <sn-table-column title={heading} />
    {/each}
    <sn-table-row tag="letters">
      {#each headings as heading (heading)}
        <span>{heading} cell</span>
      {/each}
    </sn-table-row>
  </sn-table>
  <p testid="reordered-sort">
    {headingSort == null
      ? "none"
      : `${String(headingSort.column)} ${headingSort.order}`}
  </p>
  <button
    testid="reverse-headings"
    type="button"
    onclick={() => (headings = headings.toReversed())}>Reverse</button
  >

  <sn-table testid="locked" disabled selection={null}>
    <sn-table-column title="Locked" />
    <sn-table-row tag="one"><span>One</span></sn-table-row>
  </sn-table>
</div>
