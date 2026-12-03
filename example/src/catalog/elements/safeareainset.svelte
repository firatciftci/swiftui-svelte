<script lang="ts">
  const rows = Array.from({ length: 30 }, (_, index) => index + 1);
</script>

<div class="overflow-y-auto">
  <vstack
    alignment="leading"
    spacing={8}
    padding
    maxwidth="infinity"
    framealignment="leading"
  >
    {#each rows as row (row)}
      <p>Row {row}</p>
    {/each}
  </vstack>
  <safeareainset edge="bottom">
    <p
      testid="pinned-note"
      maxwidth="infinity"
      padding
      background="systemBackground"
    >
      Pinned below the rows
    </p>
  </safeareainset>
</div>
