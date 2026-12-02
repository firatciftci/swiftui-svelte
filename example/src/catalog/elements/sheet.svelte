<script lang="ts">
  let open = $state(false);
</script>

<button variant="bordered" onclick={() => (open = true)}>Show the sheet</button>
{#if open}
  <sheet
    detents={["medium", "large"]}
    dragindicator="visible"
    presentationbackground={{ glass: "regular" }}
    onpresentedchange={() => (open = false)}
  >
    <vstack spacing={12} padding>
      <txt font="title2" weight="semibold">A sheet</txt>
      <txt color="secondary">Drag it up, or swipe it away.</txt>
      <button onclick={() => (open = false)}>Done</button>
    </vstack>
  </sheet>
{/if}
