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

<vstack
  alignment="leading"
  spacing={16}
  padding
  ona11ymagictap={() => (playing = !playing)}
  ona11yescape={() => (favorite = false)}
>
  <vstack
    ios:accessibility-focused={isTitleFocused}
    onaccessibilityfocusedchange={({ detail: focused }) =>
      (isTitleFocused = focused)}
  >
    <p font="title2" weight="bold" role="heading" aria-level={1}>
      Accessibility
    </p>
  </vstack>
  <hstack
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
  </hstack>
  <hstack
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
  </hstack>
  <hstack
    testid="remember"
    role="checkbox"
    aria-checked={remember}
    onclick={() => (remember = !remember)}
  >
    <sn-icon name={remember ? "sf:checkmark.square.fill" : "sf:square"} />
    <p>Remember me</p>
  </hstack>
  <hstack spacing={8}>
    {#each ["S", "M", "L"] as choice (choice)}
      <button
        variant="bordered"
        aria-selected={choice === size}
        onclick={() => (size = choice)}
      >
        {choice}
      </button>
    {/each}
  </hstack>
  <button variant="bordered" onclick={() => (showsCard = true)}>
    Show a modal card
  </button>
  {#if showsCard}
    <vstack
      testid="modal-card"
      aria-modal="true"
      padding
      background="secondarySystemBackground"
    >
      <p>VoiceOver stays inside this card until you close it.</p>
      <button onclick={() => (showsCard = false)}>Close</button>
    </vstack>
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
  <vstack spacing={4}>
    <p ios:rotor="Warnings" color="#c2410c">Battery is low</p>
    <p>Backup finished</p>
    <p ios:rotor="Warnings" aria-label="Storage almost full" color="#c2410c">
      Storage: 95%
    </p>
  </vstack>
  <hstack spacing={24}>
    <p ios:linked-group="total" weight="semibold">Total</p>
    <div class="flex-1"></div>
    <p testid="total-amount" ios:linked-group="total">$12.50</p>
  </hstack>
</vstack>
