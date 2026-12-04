<script lang="ts">
  import { tick } from "svelte";
  import { nativeModule } from "@sveltenative/core/native";

  const { kind }: { kind: "sn-list" | "div" } = $props();
  const diagnostics = nativeModule("diagnostics");
  const rows = Array.from({ length: 10_000 }, (_, index) => index + 1);
  let marker = $state<HTMLElement | null>(null);
  let target = $state(0);
  let memory = $state("");
  let opened = "";
  let scrolling = $state(false);

  $effect(() => {
    void diagnostics.memory().then((memory) => (opened = memory.toFixed(1)));
  });

  async function scrollThrough() {
    scrolling = true;
    const before = await diagnostics.memory();
    for (let row = 20; row <= 3000; row += 20) {
      target = row;
      await tick();
      marker?.scrollIntoView({ block: "start" });
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    const after = await diagnostics.memory();
    memory = `${opened} → ${before.toFixed(1)} → ${after.toFixed(1)} MB`;
    scrolling = false;
  }
</script>

{#snippet line(row: number)}
  {#if row === target}
    <p bind:this={marker}>Row {row}</p>
  {:else}
    <p>Row {row}</p>
  {/if}
{/snippet}

{#snippet controls()}
  <safeareainset edge="bottom">
    <div class="flex items-center gap-2 w-full p-4" background="thinMaterial">
      <button disabled={scrolling} onclick={scrollThrough}>
        Scroll through 3,000 rows
      </button>
      <div class="flex-1"></div>
      <p>{memory === "" ? "Not measured" : memory}</p>
    </div>
  </safeareainset>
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
