<script lang="ts">
  import type { TableSort } from "@sveltenative/core";

  const files = $state([
    { name: "Budget.numbers", kind: "Spreadsheet", size: 48 },
    { name: "Notes.txt", kind: "Text", size: 2 },
    { name: "Trip.key", kind: "Presentation", size: 1200 },
  ]);
  let selected = $state<string | number | null>(null);
  let sort = $state<TableSort | null>({ column: "name", order: "forward" });

  function sortBy(next: TableSort): void {
    sort = next;
    const direction = next.order === "forward" ? 1 : -1;
    files.sort((a, b) =>
      next.column === "size"
        ? (a.size - b.size) * direction
        : a.name.localeCompare(b.name) * direction,
    );
  }
</script>

<div class="flex flex-col items-center gap-0 size-full">
  <sn-table
    class="flex-1 self-stretch"
    testid="files"
    bind:selection={selected}
    {sort}
    onsortchange={({ detail }) => sortBy(detail)}
  >
    <sn-table-column id="name" title="Name" width={{ min: 160 }} />
    <sn-table-column id="kind" title="Kind" />
    <sn-table-column id="size" title="Size" width={80} />
    {#each files as file (file.name)}
      <sn-table-row tag={file.name}>
        <sn-label title={file.name} icon="sf:doc"></sn-label>
        <p color="secondary">{file.kind}</p>
        <p monospaceddigit>{file.size} KB</p>
      </sn-table-row>
    {/each}
  </sn-table>
  <p testid="table-status" font="footnote" color="secondary" padding>
    Selected: {selected ?? "nothing"}, first: {files[0]?.name}
  </p>
</div>
