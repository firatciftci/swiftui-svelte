<script lang="ts">
  import { withAnimation } from "@sveltenative/core";
  import { clamp, drag, interpolate, scroll } from "@sveltenative/core/signals";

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
  let swipeStart: { x: number; y: number } | null = null;
</script>

{#snippet content()}
  <div class="flex flex-col items-center gap-3 w-full px-4 pt-49 pb-4">
    {#each rows as row (row)}
      <p class="self-stretch" alignment="leading">Row {row}</p>
    {/each}
  </div>
{/snippet}

<div class="flex size-full flex-col">
  <div class="flex flex-col items-center gap-2 w-full p-4">
    <label class="w-full">
      Mode
      <select testid="signals-mode" variant="segmented" bind:value={mode}>
        <option value="native">Native signals</option>
        <option value="events">Event handlers</option>
      </select>
    </label>
    <p font="footnote" color="secondary" ios:fixed-size="vertical">
      With native signals, the card and the header follow your finger on the
      main thread. With event handlers, every frame of the drag and the scroll
      goes through JavaScript first.
    </p>
  </div>
  <div class="relative flex-1">
    {#if mode === "native"}
      <div
        class="absolute inset-0 overflow-y-auto"
        testid="signals-page"
        {@attach page}
      >
        {@render content()}
      </div>
      <div
        class="flex flex-col items-center gap-0.5 w-full absolute inset-x-0 top-0"
      >
        <div
          class="flex flex-col items-center justify-center gap-3 self-stretch box-content p-4"
          height={header}
          background="#1d4ed8"
        >
          <p
            testid="signals-title"
            font="title2"
            weight="bold"
            color="white"
            opacity={fade}
          >
            Swipe the card
          </p>
          <div
            class="flex flex-col items-center justify-center gap-0.5 w-fit box-content p-2"
            testid="signals-card"
            {@attach card}
            minwidth={120}
            minheight={72}
            background="white"
            radius={12}
            offset={card.translation}
            rotation={card.translation.x / 12}
            opacity={1 - clamp(Math.abs(card.translation.x) / 300, 0, 0.6)}
          >
            <p font="headline">Swipes: {swipes}</p>
          </div>
        </div>
      </div>
    {:else}
      <div
        class="absolute inset-0 overflow-y-auto"
        testid="signals-page"
        onscroll={({ detail: event }) => (scrolled = event.y)}
      >
        {@render content()}
      </div>
      <div
        class="flex flex-col items-center gap-0.5 w-full absolute inset-x-0 top-0"
      >
        <div
          class="flex flex-col items-center justify-center gap-3 self-stretch box-content p-4"
          height={interpolate(scrolled, [0, 160], [180, 88])}
          background="#1d4ed8"
        >
          <p
            testid="signals-title"
            font="title2"
            weight="bold"
            color="white"
            opacity={interpolate(scrolled, [0, 120], [1, 0])}
          >
            Swipe the card
          </p>
          <div
            class="flex flex-col items-center justify-center gap-0.5 w-fit box-content p-2 touch-pan-y"
            testid="signals-card"
            minwidth={120}
            minheight={72}
            background="white"
            radius={12}
            offset={moved}
            rotation={moved.x / 12}
            opacity={1 - clamp(Math.abs(moved.x) / 300, 0, 0.6)}
            onpointerdown={(event) =>
              (swipeStart = { x: event.clientX, y: event.clientY })}
            onpointermove={(event) => {
              if (swipeStart != null)
                moved = {
                  x: event.clientX - swipeStart.x,
                  y: event.clientY - swipeStart.y,
                };
            }}
            onpointerup={() => {
              swipeStart = null;
              if (Math.abs(moved.x) > 120) swipes += 1;
              withAnimation(() => (moved = { x: 0, y: 0 }), "bouncy");
            }}
          >
            <p font="headline">Swipes: {swipes}</p>
          </div>
        </div>
      </div>
    {/if}
  </div>
</div>
