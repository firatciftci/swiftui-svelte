<script lang="ts">
  type Placement = { zindex: number; axis: "horizontal" | "vertical" | null };

  const variants = ["split", "overlay"] as const;
  let index = $state(0);
  let primary = $state<Placement>();
  let secondary = $state<Placement>();

  function describe(placement: Placement | undefined) {
    if (placement == null) return "not reported";
    return `${placement.axis ?? "not split"}, layer ${placement.zindex}`;
  }
</script>

<vstack spacing={12} padding maxwidth="infinity" maxheight="infinity">
  <button
    variant="bordered"
    onclick={() => (index = (index + 1) % variants.length)}
    >Switch variant</button
  >
  <txt font="headline" design="monospaced" testid="arrangement-variant"
    >{variants[index]}</txt
  >
  <ios:arrangement variant={variants[index]}>
    <primary
      ratio={0.6}
      overlayedge="leading"
      onarrangementchange={(placement) => (primary = placement)}
    >
      <txt
        font="title2"
        color="white"
        background="indigo"
        radius={12}
        maxwidth="infinity"
        maxheight="infinity"
        testid="arrangement-primary">Now playing</txt
      >
    </primary>
    <secondary
      overlayedge="trailing"
      onarrangementchange={(placement) => (secondary = placement)}
    >
      <txt
        font="title2"
        background="orange"
        radius={12}
        opacity={0.85}
        maxwidth="infinity"
        maxheight="infinity"
        testid="arrangement-secondary">Lyrics</txt
      >
    </secondary>
  </ios:arrangement>
  <txt color="secondary" testid="primary-placement"
    >Primary: {describe(primary)}</txt
  >
  <txt color="secondary" testid="secondary-placement"
    >Secondary: {describe(secondary)}</txt
  >
</vstack>
