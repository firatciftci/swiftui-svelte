<script lang="ts">
  const rows = Array.from({ length: 30 }, (_, index) => index + 1);
</script>

<div class="overflow-y-auto">
  <div class="flex flex-col items-start gap-2 w-full p-4">
    {#each rows as row (row)}
      <p>Row {row}</p>
    {/each}
  </div>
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
