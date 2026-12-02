<script lang="ts">
  const rows = Array.from({ length: 30 }, (_, index) => index + 1);
</script>

<scrollview>
  <vstack
    alignment="leading"
    spacing={8}
    padding
    maxwidth="infinity"
    framealignment="leading"
  >
    {#each rows as row (row)}
      <txt>Row {row}</txt>
    {/each}
  </vstack>
  <safeareabar edge="bottom">
    <button variant="prominent" controlsize="large" onclick={() => {}}>
      Check out
    </button>
  </safeareabar>
</scrollview>
