<script lang="ts">
  import type { TableSort } from "@sveltenative/swiftui";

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

<vstack spacing={0}>
  <tableview
    bind:selection={selected}
    {sort}
    onsortchange={sortBy}
    maxheight="infinity"
  >
    <tablecolumn id="name" title="Name" width={{ min: 160 }} />
    <tablecolumn id="kind" title="Kind" />
    <tablecolumn id="size" title="Size" width={80} />
    {#each files as file (file.name)}
      <tablerow tag={file.name}>
        <labelview title={file.name} symbol="doc"></labelview>
        <txt color="secondary">{file.kind}</txt>
        <txt monospaceddigit>{file.size} KB</txt>
      </tablerow>
    {/each}
  </tableview>
  <txt testid="table-status" font="footnote" color="secondary" padding
    >Selected: {selected ?? "nothing"}, first: {files[0]?.name}</txt
  >
</vstack>
