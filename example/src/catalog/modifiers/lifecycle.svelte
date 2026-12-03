<script lang="ts">
  import type { ReservedRegion } from "@sveltenative/swiftui";
  import { env } from "@sveltenative/swiftui/env";

  const rows = Array.from({ length: 40 }, (_, index) => index + 1);
  let width = $state(0);
  let city = $state<string | number>("Paris");
  let status = $state("");
  let visible = $state(0);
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

<vstack
  spacing={16}
  padding
  onresize={({ detail: size }) => (width = Math.round(size.width))}
  onreservedregionschange={({ detail: found }) => (regions = found)}
>
  <p>This stack is {width} points wide.</p>
  <select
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
  <div class="flex h-30 flex-col gap-2 overflow-y-auto">
    {#each rows as row (row)}
      <p onappear={() => visible++} ondisappear={() => visible--}>
        Row {row}
      </p>
    {/each}
  </div>
  <p color="secondary">{visible} rows on screen</p>
  <p testid="root-regions">
    Screen, {Math.round(env.viewportWidth)}×{Math.round(env.viewportHeight)}: {describe(
      env.reservedRegions,
    )}
  </p>
  <p testid="stack-regions">
    This stack: {regions == null ? "waiting" : describe(regions)}
  </p>
</vstack>
