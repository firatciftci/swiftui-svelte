<script lang="ts">
  import { ref } from "@sveltenative/swiftui";

  const colors = [
    "red",
    "orange",
    "yellow",
    "green",
    "blue",
    "purple",
  ] as const;
  let offset = $state(0);
  const column = ref();
  let locked = $state(false);
  let phase = $state("idle");
  let lastShown = $state(0);
  let topRow: string | number | null = $state(null);
</script>

<vstack spacing={12}>
  <scrollview
    axes="horizontal"
    snap="view"
    indicators={false}
    safeareapadding={{ horizontal: 16 }}
    onscroll={(scroll) => (offset = Math.round(scroll.x))}
  >
    <hstack spacing={12}>
      {#each colors as color (color)}
        <roundedrectangle
          fill={color}
          width={220}
          height={140}
          cornerradius={20}
        />
      {/each}
    </hstack>
  </scrollview>
  <txt font="caption" color="secondary">Scrolled {offset} points</txt>
  <hstack spacing={12}>
    <button variant="bordered" onclick={() => column.scrollTo({ y: 0 })}
      >Top</button
    >
    <button
      variant="bordered"
      onclick={() => column.scrollTo({ y: 400 }, { animated: false })}
      >Offset 400</button
    >
    <button variant="bordered" onclick={() => (locked = !locked)}>
      {locked ? "Unlock" : "Lock"}
    </button>
  </hstack>
  <hstack spacing={12}>
    <button variant="bordered" onclick={() => (topRow = 15)}>Show row 15</button
    >
    <txt testid="scroll-top" font="caption" color="secondary"
      >Top row: {topRow ?? "none"}</txt
    >
  </hstack>
  <scrollview
    {@attach column}
    testid="rows"
    height={160}
    bind:scrollid={topRow}
    scrolldisabled={locked}
    onscrollphase={(event) => (phase = event.phase)}
  >
    <vstack spacing={8} padding>
      {#each Array.from({ length: 20 }, (_, index) => index + 1) as row (row)}
        <txt
          tag={row}
          padding
          background="secondarySystemBackground"
          radius={8}
          onscrollvisibility={(event) => {
            if (event.visible) lastShown = row;
          }}>Row {row}</txt
        >
      {/each}
    </vstack>
  </scrollview>
  <txt font="caption" color="secondary">
    Phase: {phase}. Last row shown: {lastShown}.
  </txt>
</vstack>
