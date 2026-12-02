<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";
  import {
    clamp,
    drag,
    interpolate,
    scroll,
  } from "@sveltenative/swiftui/signals";

  const rows = Array.from({ length: 40 }, (_, index) => index + 1);

  let mode = $state("native");
  let swipes = $state(0);

  const page = scroll();
  const card = drag({
    release: "bouncy",
    onend(state) {
      if (Math.abs(state.translation.x) > 120) swipes += 1;
    },
  });
  const header = $derived(interpolate(page.y, [0, 160], [180, 88]));
  const fade = $derived(interpolate(page.y, [0, 120], [1, 0]));

  let scrolled = $state(0);
  let moved = $state({ x: 0, y: 0 });
</script>

{#snippet content()}
  <vstack spacing={12} padding={{ horizontal: 16, top: 196, bottom: 16 }}>
    {#each rows as row (row)}
      <txt maxwidth="infinity" alignment="leading">Row {row}</txt>
    {/each}
  </vstack>
{/snippet}

<vstack spacing={0} maxwidth="infinity" maxheight="infinity">
  <vstack padding spacing={8}>
    <picker
      testid="signals-mode"
      label="Mode"
      variant="segmented"
      value={mode}
      onchange={(value) => (mode = String(value))}
    >
      <choice value="native">Native signals</choice>
      <choice value="events">Event handlers</choice>
    </picker>
    <txt font="footnote" color="secondary"
      >With native signals, the card and the header follow your finger on the
      main thread. With event handlers, every frame of the drag and the scroll
      goes through JavaScript first.</txt
    >
  </vstack>
  <zstack maxwidth="infinity" maxheight="infinity" alignment="top">
    {#if mode === "native"}
      <scrollview testid="signals-page" {@attach page}>
        {@render content()}
      </scrollview>
      <vstack
        maxwidth="infinity"
        height={header}
        background="blue.gradient"
        spacing={12}
        padding
      >
        <txt font="title2" weight="bold" color="white" opacity={fade}
          >Swipe the card</txt
        >
        <zstack
          testid="signals-card"
          {@attach card}
          width={120}
          height={72}
          background="white"
          radius={12}
          offset={card.translation}
          rotation={card.translation.x / 12}
          opacity={1 - clamp(Math.abs(card.translation.x) / 300, 0, 0.6)}
        >
          <txt font="headline">Swipes: {swipes}</txt>
        </zstack>
      </vstack>
    {:else}
      <scrollview
        testid="signals-page"
        onscroll={(event) => (scrolled = event.y)}
      >
        {@render content()}
      </scrollview>
      <vstack
        maxwidth="infinity"
        height={interpolate(scrolled, [0, 160], [180, 88])}
        background="blue.gradient"
        spacing={12}
        padding
      >
        <txt
          font="title2"
          weight="bold"
          color="white"
          opacity={interpolate(scrolled, [0, 120], [1, 0])}>Swipe the card</txt
        >
        <zstack
          testid="signals-card"
          width={120}
          height={72}
          background="white"
          radius={12}
          offset={moved}
          rotation={moved.x / 12}
          opacity={1 - clamp(Math.abs(moved.x) / 300, 0, 0.6)}
          ondrag={(event) => {
            if (event.phase === "changed") {
              moved = event.translation;
              return;
            }
            if (Math.abs(event.translation.x) > 120) swipes += 1;
            withAnimation(() => (moved = { x: 0, y: 0 }), "bouncy");
          }}
        >
          <txt font="headline">Swipes: {swipes}</txt>
        </zstack>
      </vstack>
    {/if}
  </zstack>
</vstack>
