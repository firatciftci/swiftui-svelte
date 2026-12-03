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
  <safeareabar edge="bottom">
    <button
      testid="checkout-button"
      variant="prominent"
      ios:control-size="large"
      onclick={() => {}}
    >
      Check out
    </button>
  </safeareabar>
</div>
