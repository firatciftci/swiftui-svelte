<script lang="ts">
  let rating = $state(3);
  let favorite = $state(false);
  let playing = $state(false);
  let shared = $state(false);
  let isTitleFocused = $state(true);
  let isSummaryFocused = $state(false);
</script>

<vstack
  alignment="leading"
  spacing={16}
  padding
  ona11ymagictap={() => (playing = !playing)}
  ona11yescape={() => (favorite = false)}
>
  <vstack bind:a11yfocused={isTitleFocused}>
    <p font="title2" weight="bold" a11yheading={1}>Accessibility</p>
  </vstack>
  <hstack
    font="title"
    a11ychildren="ignore"
    a11ylabel="Rating"
    a11yvalue="{rating} of 5 stars"
    ona11yadjust={({ detail: direction }) =>
      (rating = Math.min(
        5,
        Math.max(1, rating + (direction === "increment" ? 1 : -1)),
      ))}
  >
    {#each [1, 2, 3, 4, 5] as star (star)}
      <sn-icon
        name={star <= rating ? "sf:star.fill" : "sf:star"}
        color="yellow"
      />
    {/each}
  </hstack>
  <hstack
    testid="favorite"
    a11ychildren="combine"
    a11yhint="Adds the article to your favorites"
    a11yinputlabels={["Favorite", "Heart"]}
    a11ytraits={favorite ? ["button", "selected"] : "button"}
    a11yremovetraits="image"
    a11yactions={["Share"]}
    ona11yaction={() => (shared = true)}
    ona11yactivate={() => (favorite = !favorite)}
    onclick={() => (favorite = !favorite)}
  >
    <sn-icon name={favorite ? "sf:heart.fill" : "sf:heart"} color="pink" />
    <p>Favorite</p>
  </hstack>
  <p a11ysortpriority={1}>VoiceOver reads this line first.</p>
  <sn-icon name="sf:sparkles" a11yhidden />
  <button variant="bordered" onclick={() => (isSummaryFocused = true)}>
    Read the summary
  </button>
  <p
    testid="summary"
    a11yfocused={isSummaryFocused}
    ona11yfocusedchange={({ detail: focused }) => (isSummaryFocused = focused)}
  >
    3 items, $12.50 in total
  </p>
  <p color="secondary">
    {playing ? "Playing" : "Paused"}{shared ? ", shared" : ""}
  </p>
  <vstack spacing={4} a11yrotors={["Warnings"]}>
    <p a11yrotor="Warnings" color="orange">Battery is low</p>
    <p>Backup finished</p>
    <p a11yrotor="Warnings" a11ylabel="Storage almost full" color="orange">
      Storage: 95%
    </p>
  </vstack>
  <hstack spacing={24}>
    <p a11ylinkedgroup="total" weight="semibold">Total</p>
    <spacer></spacer>
    <p a11ylinkedgroup="total">$12.50</p>
  </hstack>
</vstack>
