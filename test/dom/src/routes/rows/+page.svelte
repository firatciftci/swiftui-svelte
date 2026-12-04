<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";
  import Blank from "../../Blank.svelte";

  const screen = useScreen();
  screen.title = "Rows";

  let level = $state(10);
  let isShown = $state(true);
  let items = $state(["Keep", "Trim"]);
  const events: Array<string> = $state([]);
</script>

<button testid="unmount" onclick={() => (isShown = false)}>Unmount</button>
<p testid="level">{level}</p>
<p testid="events">{events.join(",")}</p>
<sn-list testid="blank-list">
  <p testid="before">Before</p>
  <Blank />
  <p testid="after">After</p>
</sn-list>
<sn-list testid="blank-sections">
  <sn-section header="Blank">
    <p testid="above">Above</p>
    <Blank />
    <p testid="below">Below</p>
  </sn-section>
</sn-list>
{#if isShown}
  <sn-list
    testid="deletes"
    ondelete={({ detail: indices }) => {
      events.push(`delete ${indices.join(" ")}`);
      items = items.filter((_, index) => !indices.includes(index - 1));
    }}
  >
    <label testid="slider-row"
      >Level <input
        testid="slider"
        type="range"
        min={0}
        max={100}
        bind:value={level}
      /></label
    >
    {#each items as item (item)}
      <p testid="item-{item}">{item}</p>
    {/each}
  </sn-list>
{/if}
