<script lang="ts">
  import { SvelteSet } from "svelte/reactivity";
  import type { ReservedRegion } from "@sveltenative/core";
  import { env } from "@sveltenative/core/env";

  const rows = Array.from({ length: 40 }, (_, index) => index + 1);
  let width = $state(0);
  let city = $state<string | number>("Paris");
  let status = $state("");
  const onScreen = new SvelteSet<Element>();
  const visible = $derived(onScreen.size);
  const rowObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else onScreen.delete(entry.target);
    }
  });
  let regions = $state<Array<ReservedRegion>>();

  function describe(found: ReadonlyArray<ReservedRegion>): string {
    if (found.length === 0) return "none";
    return found
      .map(
        (region) =>
          `${region.kind}${region.active ? "" : " (inactive)"} at ${Math.round(region.x)}, ${Math.round(region.y)}, ${Math.round(region.width)}×${Math.round(region.height)}`,
      )
      .join("; ");
  }

  async function load(place: string | number, signal: AbortSignal) {
    status = "Loading…";
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!signal.aborted) status = `Loaded the weather for ${place}`;
  }
</script>

<div
  class="flex flex-col items-center gap-4 w-full p-4"
  onresize={({ detail: size }) => (width = Math.round(size.width))}
  onreservedregionschange={({ detail: found }) => (regions = found)}
>
  <p>This stack is {width} points wide.</p>
  <select
    class="w-full"
    value={city}
    variant="segmented"
    onchange={(event) => (city = event.currentTarget.value)}
  >
    <option value="Paris">Paris</option>
    <option value="Tokyo">Tokyo</option>
  </select>
  <p
    {@attach () => {
      const controller = new AbortController();
      void load(city, controller.signal);
      return () => controller.abort();
    }}
  >
    {status}
  </p>
  <div
    testid="lifecycle-rows"
    class="flex h-30 flex-col gap-2 self-stretch overflow-y-auto"
  >
    {#each rows as row (row)}
      <p
        {@attach (row) => {
          rowObserver.observe(row);
          return () => rowObserver.unobserve(row);
        }}
      >
        Row {row}
      </p>
    {/each}
  </div>
  <p testid="rows-on-screen" color="secondary">{visible} rows on screen</p>
  <p testid="root-regions">
    Screen, {Math.round(env.viewportWidth)}×{Math.round(env.viewportHeight)}: {describe(
      env.reservedRegions,
    )}
  </p>
  <p testid="stack-regions">
    This stack: {regions == null ? "waiting" : describe(regions)}
  </p>
</div>
