<script lang="ts">
  let action = $state("none");
</script>

<div class="flex flex-col items-center gap-4 w-fit p-4">
  <button
    variant="bordered"
    ios:popover-tip={{
      id: "catalog-share",
      title: "Share a page",
      message: "Send this page to a friend.",
      icon: "sf:square.and.arrow.up",
      actions: [{ id: "later", title: "Maybe later" }],
    }}
    ontipaction={({ detail: id }) => (action = id)}
  >
    <sn-label title="Share" icon="sf:square.and.arrow.up"></sn-label>
  </button>
  <p testid="popover-tip-action" font="footnote" color="secondary">
    Action: {action}
  </p>
</div>
