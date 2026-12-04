<script lang="ts">
  import { nativeModule } from "@sveltenative/core/native";

  const { kind }: { kind: "sn-list" | "div" } = $props();
  const diagnostics = nativeModule("diagnostics");
  const rows = Array.from({ length: 10_000 }, (_, index) => index + 1);
  const elements: Array<HTMLElement | null> = [];
  let opened = $state<number | null>(null);
  let memory = $state("");
  let scrolling = $state(false);

  const wait = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms));

  async function settled() {
    let lowest = Infinity;
    for (let pass = 0; pass < 8; pass++) {
      __nativeGC();
      await wait(250);
      lowest = Math.min(lowest, await diagnostics.memory());
    }
    return lowest;
  }

  $effect(() => {
    void diagnostics
      .frame()
      .then(settled)
      .then((memory) => (opened = memory));
  });

  async function scrollTo(row: number) {
    elements[row]?.scrollIntoView({ block: "start" });
    await wait(30);
    await diagnostics.frame();
  }

  async function scrollThrough() {
    scrolling = true;
    for (let row = 20; row <= 300; row += 20) await scrollTo(row);
    const before = await settled();
    let peak = before;
    for (let row = 320; row <= 3000; row += 20) {
      await scrollTo(row);
      if (row % 300 === 0) peak = Math.max(peak, await diagnostics.memory());
    }
    const after = await settled();
    memory = `${[opened ?? 0, before, peak, after].map((value) => value.toFixed(1)).join(" → ")} MB`;
    scrolling = false;
  }
</script>

{#snippet line(row: number)}
  <p bind:this={elements[row]}>Row {row}</p>
{/snippet}

{#snippet controls()}
  <sn-bar edge="bottom">
    <div class="flex items-center gap-2 w-full p-4" background="thinMaterial">
      <button disabled={scrolling || opened == null} onclick={scrollThrough}>
        Scroll through 3,000 rows
      </button>
      <div class="flex-1"></div>
      <p>
        {opened == null ? "Measuring" : memory === "" ? "Not measured" : memory}
      </p>
    </div>
  </sn-bar>
{/snippet}

<sn-screen title="10,000 rows" titledisplaymode="inline">
  {#if kind === "sn-list"}
    <sn-list>
      {#each rows as row (row)}
        {@render line(row)}
      {/each}
      {@render controls()}
    </sn-list>
  {:else}
    <div class="flex flex-col items-start gap-3 overflow-y-auto p-4">
      {#each rows as row (row)}
        {@render line(row)}
      {/each}
      {@render controls()}
    </div>
  {/if}
</sn-screen>
