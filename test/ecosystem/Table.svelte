<script lang="ts">
  import {
    createSortedRowModel,
    createTable,
    rowSortingFeature,
    sortFns,
    tableFeatures,
  } from "@tanstack/svelte-table";

  const table = createTable({
    features: tableFeatures({
      rowSortingFeature,
      sortedRowModel: createSortedRowModel(),
      sortFns,
    }),
    data: [
      { name: "Ada", age: 36 },
      { name: "Linus", age: 28 },
    ],
    columns: [{ accessorKey: "name" }, { accessorKey: "age" }],
    initialState: { sorting: [{ id: "age", desc: false }] },
  });
</script>

<sn-list testid="rows">
  {#each table.getRowModel().rows as row (row.id)}
    <txt>{row.original.name}: {row.original.age}</txt>
  {/each}
</sn-list>
<button onclick={() => table.getColumn("age")?.toggleSorting(true)}
  >Oldest first</button
>
