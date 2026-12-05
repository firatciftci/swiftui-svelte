<script lang="ts">
  import Bell from "@lucide/svelte/icons/bell";
  import Camera from "@lucide/svelte/icons/camera";
  import Heart from "@lucide/svelte/icons/heart";
  import House from "@lucide/svelte/icons/house";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import Search from "@lucide/svelte/icons/search";
  import Settings from "@lucide/svelte/icons/settings";
  import Star from "@lucide/svelte/icons/star";
  import PhosphorBell from "phosphor-svelte/lib/Bell";
  import PhosphorCamera from "phosphor-svelte/lib/Camera";
  import PhosphorHeart from "phosphor-svelte/lib/Heart";
  import PhosphorHorse from "phosphor-svelte/lib/Horse";

  const lucide = [Bell, Camera, Heart, House, MapPin, Search, Settings, Star];
  const phosphor = [PhosphorBell, PhosphorCamera, PhosphorHeart, PhosphorHorse];
  const weights = [
    "thin",
    "light",
    "regular",
    "bold",
    "fill",
    "duotone",
  ] as const;
  let strokeWidth = $state(2);
</script>

<form>
  <sn-section header="Lucide">
    <div class="flex items-center gap-4 w-fit" testid="lucide-icons">
      {#each lucide as Icon, index (index)}
        <Icon size={28} {strokeWidth} />
      {/each}
    </div>
    <input
      testid="stroke-width"
      type="range"
      aria-label="Stroke width"
      value={strokeWidth}
      min={0.5}
      max={3}
      step={0.5}
      oninput={(event) => (strokeWidth = event.currentTarget.valueAsNumber)}
    />
    <p>Stroke width</p>
  </sn-section>
  <sn-section header="Phosphor">
    {#each weights as weight (weight)}
      <div class="flex items-center gap-4 w-full" testid="phosphor-{weight}">
        {#each phosphor as Icon, index (index)}
          <Icon size={28} {weight} />
        {/each}
        <div class="flex-1"></div>
        <p color="secondary">{weight}</p>
      </div>
    {/each}
    <div class="flex items-center gap-4 w-full" testid="phosphor-labeled">
      <PhosphorHeart size={28} aria-label="Favorite" />
      <PhosphorBell size={28}><title>Notifications</title></PhosphorBell>
      <div class="flex-1"></div>
      <p color="secondary">labeled</p>
    </div>
  </sn-section>
</form>
