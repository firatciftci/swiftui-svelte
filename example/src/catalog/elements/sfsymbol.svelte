<script lang="ts">
  let rings = $state(0);
  let shown = $state(true);
</script>

<vstack alignment="leading" spacing={20}>
  <hstack spacing={20} font="largeTitle">
    <sfsymbol name="heart" variant="circle fill" color="pink" />
    <sfsymbol name="wifi" value={0.5} label="Wi-Fi at half strength" />
    <sfsymbol
      name="cloud.sun.rain"
      rendering="palette"
      colors={["gray", "yellow", "blue"]}
    />
    <btn onclick={() => rings++}>
      <sfsymbol name="bell" effect="bounce" trigger={rings} label="Ring" />
    </btn>
    <btn onclick={() => rings++}>
      <sfsymbol name="star" effect="scale" trigger={rings} label="Grow" />
    </btn>
  </hstack>
  <hstack spacing={20}>
    <btn testid="appear-toggle" onclick={() => (shown = !shown)}
      >Show or hide</btn
    >
    <sfsymbol
      testid="appear-symbol"
      name="sparkles"
      font="largeTitle"
      color="#ff0000"
      effect="appear"
      active={shown}
      label="Sparkles"
    />
    <btn onclick={() => rings++}>
      <sfsymbol
        name="square.stack.3d.up"
        font="largeTitle"
        effect="bounce"
        effectscope="byLayer"
        trigger={rings}
        label="Bounce each layer"
      />
    </btn>
  </hstack>
</vstack>
