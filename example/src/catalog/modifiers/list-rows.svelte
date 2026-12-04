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
      ios:delete-disabled={row === "Pinned"}
      ios:selection-disabled={row === "Pinned"}
      ios:move-disabled={row === "Pinned"}
      ios:row-background={row === "Pinned" ? "#FFCC0033" : undefined}
      ios:row-separator-tint="orange"
    >
      {row}
    </p>
  {/each}
  <p
    testid="selected"
    color="secondary"
    ios:row-insets={{ vertical: 16, horizontal: 32 }}
    ios:row-separator="hidden"
    ios:delete-disabled
    ios:move-disabled
  >
    Selected: {selected ?? "nothing"}
  </p>
</sn-list>
