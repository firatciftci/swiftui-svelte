<script lang="ts">
  let open = $state(false);
</script>

<button variant="bordered" onclick={() => (open = true)}>
  What's new?
  {#if open}
    <popover
      adaptation="popover"
      arrowedge="top"
      onpresentedchange={() => (open = false)}
    >
      <txt padding width={240}
        >Popovers point at the button that opens them.</txt
      >
    </popover>
  {/if}
</button>
