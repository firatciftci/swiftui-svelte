<script lang="ts">
  let open = $state(false);
  let source = $state("nothing yet");
</script>

<vstack spacing={12}>
  <button variant="bordered" onclick={() => (open = true)}>
    Change the photo
    {#if open}
      <confirmationdialog
        title="Change the photo"
        titlevisibility="visible"
        onpresentedchange={() => (open = false)}
      >
        <button onclick={() => (source = "the camera")}>Take a photo</button>
        <button onclick={() => (source = "the library")}
          >Choose from the library</button
        >
        <button role="cancel">Cancel</button>
      </confirmationdialog>
    {/if}
  </button>
  <txt color="secondary">Picked {source}</txt>
</vstack>
