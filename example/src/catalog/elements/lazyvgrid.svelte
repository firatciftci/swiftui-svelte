<script lang="ts">
  const symbols: Array<`sf:${string}`> = [
    "sf:sun.max",
    "sf:moon",
    "sf:cloud",
    "sf:cloud.rain",
    "sf:snowflake",
    "sf:wind",
    "sf:bolt",
    "sf:rainbow",
    "sf:tornado",
    "sf:thermometer.sun",
    "sf:umbrella",
    "sf:drop",
  ];
</script>

<div class="overflow-y-auto">
  <lazyvgrid columns={[{ adaptive: 80 }]} spacing={12} padding>
    {#each symbols as name (name)}
      <sn-icon
        {name}
        font="title"
        width={80}
        height={80}
        background="secondarySystemBackground"
        radius={12}
      />
    {/each}
  </lazyvgrid>
</div>
