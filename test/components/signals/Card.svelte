<script lang="ts">
  import { env } from "@sveltenative/core/env";
  import { clamp, drag, interpolate, scroll } from "@sveltenative/core/signals";

  let thrown = $state(0);
  let ended = $state(0);
  const card = drag({
    release: "spring",
    onend(state) {
      ended = state.translation.x;
      if (Math.abs(state.translation.x) > 120)
        thrown = Math.sign(state.translation.x);
    },
  });
  const page = scroll();
  const x = $derived(card.translation.x + thrown * 600);
  const rotation = $derived(x / 20);
  const opacity = $derived(
    1 - clamp(Math.abs(card.translation.x) / 300, 0, 0.6),
  );
  const header = $derived(interpolate(page.y, [0, 120], [180, 64]));
</script>

<div class="overflow-y-auto" testid="page" {@attach page}>
  <div
    class="flex flex-col items-center justify-center gap-0.5 w-fit"
    testid="header"
    height={header}
    opacity={1 - page.y / env.viewportHeight}
  >
    <p testid="ended">Ended at {ended}</p>
  </div>
  <div
    testid="card"
    {@attach card}
    offset={{ x, y: card.translation.y }}
    {rotation}
    {opacity}
    onclick={() => (ended = card.translation.x)}
  ></div>
</div>
