<script lang="ts">
  import { move } from "@sveltenative/swiftui";

  const rows = $state(["A", "B", "C", "D"]);
  let picked = $state<string | number | null>(null);
  let editing = $state(false);
  let moves = $state(0);
  const pickedText = $derived(
    [picked ?? "none", editing ? "editing" : "done", moves].join(" "),
  );
</script>

<sn-list testid="rows" bind:selection={picked} bind:editing>
  <sn-section
    testid="section"
    indexlabel="R"
    ondelete={({ detail: indices }) => {
      for (const index of indices.toSorted((a, b) => b - a)) {
        rows.splice(index, 1);
      }
    }}
    onmove={({ detail: { from, to } }) => {
      move(rows, from, to);
      moves++;
    }}
  >
    {#each rows as row (row)}
      <p tag={row} ios:row-separator="hidden">{row}</p>
    {/each}
  </sn-section>
  <p testid="picked">{pickedText}</p>
</sn-list>
<sn-list
  testid="locked"
  selection="A"
  onselectionchange={() => {}}
  editing={false}
  oneditingchange={() => {}}
/>
<sn-list testid="plain" />
<sn-list>
  <sn-section testid="collapsible" onexpandedchange={() => {}} />
</sn-list>
<sn-table testid="sortable" onsortchange={() => {}}>
  <sn-table-column title="Name" />
</sn-table>
<ios:tip
  testid="tip"
  tip={{ id: "lists", title: "Lists" }}
  ontipaction={() => {}}
/>
