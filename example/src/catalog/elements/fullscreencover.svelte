<script lang="ts">
  let open = $state(false);
</script>

<button variant="bordered" onclick={() => (open = true)}>Show the cover</button>
{#if open}
  <fullscreencover
    dismissible={false}
    presentationbackground="clear"
    onpresentedchange={() => (open = false)}
  >
    <vstack spacing={16} padding>
      <txt font="title2" weight="semibold">A full-screen cover</txt>
      <button variant="prominent" onclick={() => (open = false)}>Close</button>
    </vstack>
  </fullscreencover>
{/if}
