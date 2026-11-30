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
      <labelview tag={item.name} title={item.name} symbol="doc"></labelview>
    {:else}
      <disclosuregroup>
        <label>
          <labelview title={item.name} symbol="folder"></labelview>
        </label>
        {@render outline(item.children)}
      </disclosuregroup>
    {/if}
  {/each}
{/snippet}

<list variant="sidebar" bind:selection={selected}>
  <sectionview header="Recents" bind:expanded={recents}>
    <labelview tag="Notes.txt" title="Notes.txt" symbol="doc"></labelview>
  </sectionview>
  <sectionview header="Files">
    {@render outline(files)}
  </sectionview>
  <sectionview header="Settings">
    <disclosuregroup title="Advanced" bind:expanded>
      <toggle bind:checked={logging}>Debug logging</toggle>
    </disclosuregroup>
    <txt testid="outline-status" font="footnote" color="secondary"
      >Selected: {selected ?? "nothing"}, recents {recents
        ? "shown"
        : "hidden"}</txt
    >
  </sectionview>
</list>
