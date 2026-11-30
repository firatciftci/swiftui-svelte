<script lang="ts">
  let action = $state("none");
  let saved = $state(false);
</script>

<vstack spacing={16} padding alignment="leading">
  <tipview
    testid="favorites-tip"
    tip={{
      id: "catalog-favorites",
      title: "Save favorites",
      message: "Tap the star to keep a page at the top of your list.",
      symbol: "star",
      actions: [{ id: "learn", title: "Learn more" }],
      invalidated: saved,
    }}
    ontipaction={(id) => (action = id)}
  />
  <btn variant="bordered" onclick={() => (saved = true)}>
    <labelview title="Save to favorites" symbol="star"></labelview>
  </btn>
  <txt testid="tip-action" font="footnote" color="secondary"
    >Action: {action}</txt
  >
</vstack>
