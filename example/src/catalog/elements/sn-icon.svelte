<script lang="ts">
  let rings = $state(0);
  let shown = $state(true);
</script>

<div class="flex flex-col items-start gap-5 w-fit">
  <div class="flex items-center gap-5 w-fit" font="largeTitle">
    <sn-icon name="sf:heart" variant="circle fill" color="pink" />
    <sn-icon name="sf:wifi" value={0.5} label="Wi-Fi at half strength" />
    <sn-icon
      name="sf:cloud.sun.rain"
      rendering="palette"
      colors={["gray", "yellow", "blue"]}
    />
    <button onclick={() => rings++}>
      <sn-icon name="sf:bell" effect="bounce" trigger={rings} label="Ring" />
    </button>
    <button onclick={() => rings++}>
      <sn-icon name="sf:star" effect="scale" trigger={rings} label="Grow" />
    </button>
  </div>
  <p font="headline">Icon sets</p>
  <div class="flex items-center gap-5 w-fit" font="largeTitle">
    <sn-icon name="favorite" label="Favorite" />
    <sn-icon name="lucide:heart" size={34} color="pink" label="Lucide heart" />
    <sn-icon
      name="lucide:star"
      size={34}
      strokewidth={1}
      color="orange"
      label="Lucide star, thin"
    />
    <sn-icon
      name="hugeicons:favourite"
      size={34}
      color="red"
      label="Hugeicons heart"
    />
    <sn-icon
      name="material-symbols:favorite"
      size={34}
      color="pink"
      label="Material Symbols heart"
    />
    <sn-icon name="app:logo" size={34} color="indigo" label="App logo" />
    <sn-icon
      name="lucide:heart"
      ios="sf:heart.fill"
      size={34}
      color="pink"
      label="Heart, with an SF Symbol on iOS"
    />
  </div>
  <div class="flex items-center gap-5 w-fit">
    <button testid="appear-toggle" onclick={() => (shown = !shown)}
      >Show or hide</button
    >
    <sn-icon
      testid="appear-symbol"
      name="sf:sparkles"
      font="largeTitle"
      color="#ff0000"
      effect="appear"
      active={shown}
      label="Sparkles"
    />
    <button onclick={() => rings++}>
      <sn-icon
        name="sf:square.stack.3d.up"
        font="largeTitle"
        effect="bounce"
        effectscope="byLayer"
        trigger={rings}
        label="Bounce each layer"
      />
    </button>
  </div>
</div>
