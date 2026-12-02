<script lang="ts">
  let rings = $state(0);
  let shown = $state(true);
</script>

<vstack alignment="leading" spacing={20}>
  <hstack spacing={20} font="largeTitle">
    <sn-icon name="heart" variant="circle fill" color="pink" />
    <sn-icon name="wifi" value={0.5} label="Wi-Fi at half strength" />
    <sn-icon
      name="cloud.sun.rain"
      rendering="palette"
      colors={["gray", "yellow", "blue"]}
    />
    <button onclick={() => rings++}>
      <sn-icon name="bell" effect="bounce" trigger={rings} label="Ring" />
    </button>
    <button onclick={() => rings++}>
      <sn-icon name="star" effect="scale" trigger={rings} label="Grow" />
    </button>
  </hstack>
  <hstack spacing={20}>
    <button testid="appear-toggle" onclick={() => (shown = !shown)}
      >Show or hide</button
    >
    <sn-icon
      testid="appear-symbol"
      name="sparkles"
      font="largeTitle"
      color="#ff0000"
      effect="appear"
      active={shown}
      label="Sparkles"
    />
    <button onclick={() => rings++}>
      <sn-icon
        name="square.stack.3d.up"
        font="largeTitle"
        effect="bounce"
        effectscope="byLayer"
        trigger={rings}
        label="Bounce each layer"
      />
    </button>
  </hstack>
</vstack>
