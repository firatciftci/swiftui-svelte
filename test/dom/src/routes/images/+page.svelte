<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  type Fit = "fit" | "fill" | "stretch" | "tile";

  const screen = useScreen();
  screen.title = "Images";

  const swatch =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR42mP4b8eAFTEMLQkAN1lPQb7z0+8AAAAASUVORK5CYII=";
  const hostile: unknown = "cover; background: red";
  const hostileSource = `${swatch}"); background: red; x: url("`;
  let fit: Fit = $state("fill");
</script>

<div class="flex flex-col gap-2">
  <img testid="default" src={swatch} width={64} height={32} alt="Default" />
  <img testid="fit" src={swatch} width={64} height={32} fit="fit" alt="Fit" />
  <img
    testid="fill"
    src={swatch}
    width={64}
    height={32}
    fit="fill"
    alt="Fill"
  />
  <img
    testid="stretch"
    src={swatch}
    width={64}
    height={32}
    fit="stretch"
    alt="Stretch"
  />
  <img
    testid="tile"
    src={swatch}
    width={64}
    height={32}
    fit="tile"
    alt="Tile"
  />
  <img
    testid="dynamic"
    src={swatch}
    width={64}
    height={32}
    {fit}
    style="opacity: 0.9"
    alt="Dynamic"
  />
  <img
    testid="hostile"
    src={swatch}
    width={64}
    height={32}
    fit={hostile as Fit}
    alt="Hostile"
  />
  <img
    testid="hostile-source"
    src={hostileSource}
    width={64}
    height={32}
    fit="tile"
    alt="Hostile source"
  />
  {#each ["fit", "fill", "stretch", "tile"] as const as name (name)}
    <button type="button" onclick={() => (fit = name)}>Use {name}</button>
  {/each}
</div>
