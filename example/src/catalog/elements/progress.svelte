<script lang="ts">
  let uploaded = $state(3);
</script>

<vstack spacing={16} padding>
  <progress value={uploaded} max={10}>
    <txt>{uploaded} of 10 files</txt>
  </progress>
  <button variant="bordered" onclick={() => (uploaded = (uploaded + 1) % 11)}>
    Upload one more
  </button>
  <progress>
    <txt>Loading</txt>
  </progress>
</vstack>
