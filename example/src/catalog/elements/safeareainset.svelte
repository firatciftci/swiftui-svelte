<script lang="ts">
  const rows = Array.from({ length: 30 }, (_, index) => index + 1);
</script>

<div class="overflow-y-auto">
  <div class="flex flex-col items-start gap-2 w-full p-4">
    {#each rows as row (row)}
      <p>Row {row}</p>
    {/each}
  </div>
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
