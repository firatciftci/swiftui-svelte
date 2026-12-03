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
  let open = $state(false);
  let logging = $state(false);
</script>

{#snippet outline(items: Array<Item>)}
  {#each items as item (item.name)}
    {#if item.children == null}
      <sn-label tag={item.name} title={item.name} icon="sf:doc" />
    {:else}
      <details>
        <summary><sn-label title={item.name} icon="sf:folder" /></summary>
        {@render outline(item.children)}
      </details>
    {/if}
  {/each}
{/snippet}

<sn-list variant="sidebar" bind:selection={selected}>
  <sn-section header="Recents" bind:expanded={recents}>
    <sn-label
      testid="recent-file"
      tag="Notes.txt"
      title="Notes.txt"
      icon="sf:doc"
    />
  </sn-section>
  <sn-section header="Files">
    {@render outline(files)}
  </sn-section>
  <sn-section header="Settings">
    <details {open} ontoggle={(event) => (open = event.currentTarget.open)}>
      <summary>Advanced</summary>
      <label>
        Debug logging
        <input type="checkbox" bind:checked={logging} />
      </label>
    </details>
    <p testid="details-open" font="footnote" color="secondary">
      Advanced: {open ? "open" : "closed"}
    </p>
    <p testid="outline-status" font="footnote" color="secondary">
      Selected: {selected ?? "nothing"}, recents {recents ? "shown" : "hidden"}
    </p>
  </sn-section>
</sn-list>
