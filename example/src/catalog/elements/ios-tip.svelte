<script lang="ts">
  let action = $state("none");
  let saved = $state(false);
</script>

<div class="flex flex-col items-start gap-4 w-fit p-4">
  <ios:tip
    testid="favorites-tip"
    tip={{
      id: "catalog-favorites",
      title: "Save favorites",
      message: "Tap the star to keep a page at the top of your list.",
      icon: "sf:star",
      actions: [{ id: "learn", title: "Learn more" }],
      invalidated: saved,
    }}
    ontipaction={({ detail: id }) => (action = id)}
  />
  <button variant="bordered" onclick={() => (saved = true)}>
    <sn-label title="Save to favorites" icon="sf:star"></sn-label>
  </button>
  <p testid="tip-action" font="footnote" color="secondary">Action: {action}</p>
</div>
