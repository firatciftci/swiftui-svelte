<script lang="ts">
  import { move } from "@sveltenative/swiftui";

  let rows = $state(["Pinned", "Second", "Third", "Fourth"]);
  let selected = $state<string | number | null>(null);
</script>

<sn-list
  selection={selected}
  onselectionchange={({ detail: tag }) => (selected = tag)}
  ondelete={({ detail: indices }) =>
    (rows = rows.filter((_, index) => !indices.includes(index)))}
  onmove={({ detail: { from, to } }) => move(rows, from, to)}
>
  {#each rows as row (row)}
    <p
      tag={row}
      deletedisabled={row === "Pinned"}
      selectiondisabled={row === "Pinned"}
      movedisabled={row === "Pinned"}
      rowbackground={row === "Pinned" ? "#FFCC0033" : undefined}
      rowseparatortint="orange"
    >
      {row}
    </p>
  {/each}
  <p
    testid="selected"
    color="secondary"
    rowinsets={{ vertical: 16, horizontal: 32 }}
    rowseparator="hidden"
    deletedisabled
    movedisabled
  >
    Selected: {selected ?? "nothing"}
  </p>
</sn-list>
