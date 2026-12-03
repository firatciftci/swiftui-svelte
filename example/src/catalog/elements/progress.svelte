<script lang="ts">
  let uploaded = $state(3);
</script>

<vstack spacing={16} padding>
  <progress value={uploaded} max={10}>
    <p>{uploaded} of 10 files</p>
  </progress>
  <button variant="bordered" onclick={() => (uploaded = (uploaded + 1) % 11)}>
    Upload one more
  </button>
  <progress>
    <p>Loading</p>
  </progress>
</vstack>
