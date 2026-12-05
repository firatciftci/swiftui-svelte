<script lang="ts">
  let uploaded = $state(3);
</script>

<div class="flex flex-col items-center gap-4 w-full p-4">
  <progress class="w-full" value={uploaded} max={10}>
    <p>{uploaded} of 10 files</p>
  </progress>
  <button variant="bordered" onclick={() => (uploaded = (uploaded + 1) % 11)}>
    Upload one more
  </button>
  <progress>
    <p>Loading</p>
  </progress>
</div>
