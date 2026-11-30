<script lang="ts">
  let action = $state("none");
</script>

<vstack spacing={16} padding>
  <btn
    variant="bordered"
    popovertip={{
      id: "catalog-share",
      title: "Share a page",
      message: "Send this page to a friend.",
      symbol: "square.and.arrow.up",
      actions: [{ id: "later", title: "Maybe later" }],
    }}
    ontipaction={(id) => (action = id)}
  >
    <labelview title="Share" symbol="square.and.arrow.up"></labelview>
  </btn>
  <txt testid="popover-tip-action" font="footnote" color="secondary"
    >Action: {action}</txt
  >
</vstack>
