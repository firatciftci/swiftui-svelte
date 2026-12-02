<script lang="ts">
  type Item = { name: string; children?: Array<Item> };

  const files: Array<Item> = [
    {
      name: "Documents",
      children: [
        {
          name: "Taxes",
          children: [{ name: "2025.pdf" }, { name: "2026.pdf" }],
        },
        { name: "Resume.pages" },
      ],
    },
    { name: "Photos", children: [{ name: "Beach.heic" }] },
  ];
  let selected = $state<string | number | null>(null);
  let recents = $state(true);
  let expanded = $state(false);
  let logging = $state(false);
</script>

{#snippet outline(items: Array<Item>)}
  {#each items as item (item.name)}
    {#if item.children == null}
      <sn-label tag={item.name} title={item.name} symbol="doc"></sn-label>
    {:else}
      <disclosuregroup>
        <label>
          <sn-label title={item.name} symbol="folder"></sn-label>
        </label>
        {@render outline(item.children)}
      </disclosuregroup>
    {/if}
  {/each}
{/snippet}

<sn-list variant="sidebar" bind:selection={selected}>
  <sn-section header="Recents" bind:expanded={recents}>
    <sn-label tag="Notes.txt" title="Notes.txt" symbol="doc"></sn-label>
  </sn-section>
  <sn-section header="Files">
    {@render outline(files)}
  </sn-section>
  <sn-section header="Settings">
    <disclosuregroup title="Advanced" bind:expanded>
      <toggle bind:checked={logging}>Debug logging</toggle>
    </disclosuregroup>
    <txt testid="outline-status" font="footnote" color="secondary"
      >Selected: {selected ?? "nothing"}, recents {recents
        ? "shown"
        : "hidden"}</txt
    >
  </sn-section>
</sn-list>
