<script lang="ts">
  let rating = $state(3);
  let favorite = $state(false);
  let playing = $state(false);
  let shared = $state(false);
  let isTitleFocused = $state(true);
  let isSummaryFocused = $state(false);
  let remember = $state(false);
  let size = $state("M");
  let showsCard = $state(false);

  function adjust(event: KeyboardEvent): void {
    const step = { ArrowUp: 1, ArrowDown: -1 }[event.key] ?? 0;
    rating = Math.min(5, Math.max(1, rating + step));
  }
</script>

<div
  class="flex flex-col items-start gap-4 w-full p-4"
  ona11ymagictap={() => (playing = !playing)}
  ona11yescape={() => (favorite = false)}
>
  <div
    class="flex flex-col items-center gap-0.5 w-fit"
    ios:accessibility-focused={isTitleFocused}
    onaccessibilityfocusedchange={({ detail: focused }) =>
      (isTitleFocused = focused)}
  >
    <p font="title2" weight="bold" role="heading" aria-level={1}>
      Accessibility
    </p>
  </div>
  <div
    class="flex items-center gap-2 w-fit"
    testid="rating"
    font="title"
    role="slider"
    aria-label="Rating"
    aria-valuenow={rating}
    aria-valuemin={1}
    aria-valuemax={5}
    aria-valuetext="{rating} of 5 stars"
    onkeydown={adjust}
  >
    {#each [1, 2, 3, 4, 5] as star (star)}
      <button variant="plain" onclick={() => (rating = star)}>
        <sn-icon
          name={star <= rating ? "sf:star.fill" : "sf:star"}
          color="yellow"
        />
      </button>
    {/each}
  </div>
  <div
    class="flex items-center gap-2 w-fit"
    testid="favorite"
    aria-description="Adds the article to your favorites"
    ios:input-labels={["Favorite", "Heart"]}
    role="button"
    aria-pressed={favorite}
    ona11yactivate={() => (favorite = !favorite)}
    onclick={() => (favorite = !favorite)}
  >
    <sn-icon name={favorite ? "sf:heart.fill" : "sf:heart"} color="pink" />
    <p>Favorite</p>
    <sn-actions>
      <button onclick={() => (shared = true)}>Share</button>
    </sn-actions>
  </div>
  <div
    class="flex items-center gap-2 w-fit"
    testid="remember"
    role="checkbox"
    aria-checked={remember}
    onclick={() => (remember = !remember)}
  >
    <sn-icon name={remember ? "sf:checkmark.square.fill" : "sf:square"} />
    <p>Remember me</p>
  </div>
  <div class="flex items-center gap-2 w-fit">
    {#each ["S", "M", "L"] as choice (choice)}
      <button
        variant="bordered"
        aria-selected={choice === size}
        onclick={() => (size = choice)}
      >
        {choice}
      </button>
    {/each}
  </div>
  <button variant="bordered" onclick={() => (showsCard = true)}>
    Show a modal card
  </button>
  {#if showsCard}
    <div
      class="flex flex-col items-center gap-0.5 w-fit p-4"
      testid="modal-card"
      aria-modal="true"
      background="secondarySystemBackground"
    >
      <p>VoiceOver stays inside this card until you close it.</p>
      <button onclick={() => (showsCard = false)}>Close</button>
    </div>
  {/if}
  <p style="reading-order: -1">VoiceOver reads this line first.</p>
  <sn-icon name="sf:sparkles" aria-hidden="true" />
  <button variant="bordered" onclick={() => (isSummaryFocused = true)}>
    Read the summary
  </button>
  <p
    testid="summary"
    ios:accessibility-focused={isSummaryFocused}
    onaccessibilityfocusedchange={({ detail: focused }) =>
      (isSummaryFocused = focused)}
  >
    3 items, $12.50 in total
  </p>
  <button
    variant="bordered"
    ios:traits="startsMediaSession"
    onclick={() => (playing = !playing)}
  >
    {playing ? "Pause" : "Play"}
  </button>
  <p color="secondary">
    {playing ? "Playing" : "Paused"}{shared ? ", shared" : ""}
  </p>
  <div class="flex flex-col items-center gap-1 w-fit">
    <p ios:rotor="Warnings" color="light-dark(#c2410c, #fb923c)">
      Battery is low
    </p>
    <p>Backup finished</p>
    <p
      ios:rotor="Warnings"
      aria-label="Storage almost full"
      color="light-dark(#c2410c, #fb923c)"
    >
      Storage: 95%
    </p>
  </div>
  <div class="flex items-center gap-6 w-full">
    <p ios:linked-group="total" weight="semibold">Total</p>
    <div class="flex-1"></div>
    <p testid="total-amount" ios:linked-group="total">$12.50</p>
  </div>
</div>
