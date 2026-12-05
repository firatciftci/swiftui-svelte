<script lang="ts">
  import { tick } from "svelte";

  let kind = $state<string | number>("list");
  let count = $state(30);
  let target = $state(0);
  const rows = $derived(Array.from({ length: count }, (_, index) => index + 1));
  const elements: Array<HTMLElement | null> = [];

  async function addRows(waitsAFrame: boolean) {
    count += 20;
    target = count;
    await tick();
    if (waitsAFrame)
      await new Promise((resolve) => requestAnimationFrame(resolve));
    elements[target]?.scrollIntoView();
  }
</script>

{#snippet row(index: number)}
  <p bind:this={elements[index]}>Row {index}</p>
{/snippet}

<sn-screen title="Scroll into view" titledisplaymode="inline">
  <vstack spacing={8}>
    <vstack spacing={8} padding ios:fixed-size="vertical">
      <select bind:value={kind} variant="segmented">
        <option value="list">List</option>
        <option value="div">Scrolling div</option>
      </select>
      <button onclick={() => addRows(false)}>Add 20 rows and scroll</button>
      <button onclick={() => addRows(true)}>
        Add 20 rows and scroll a frame later
      </button>
      <p testid="scroll-target" color="secondary">
        {target === 0 ? "No rows added" : `Scrolled to row ${target}`}
      </p>
    </vstack>
    {#if kind === "list"}
      <sn-list testid="new-rows" variant="plain">
        {#each rows as index (index)}
          {@render row(index)}
        {/each}
      </sn-list>
    {:else}
      <div testid="new-rows" class="flex flex-1 flex-col gap-2 overflow-y-auto">
        {#each rows as index (index)}
          {@render row(index)}
        {/each}
      </div>
    {/if}
  </vstack>
</sn-screen>
