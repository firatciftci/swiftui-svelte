<script lang="ts">
  let picking = $state(false);
  let photos = $state<
    Array<{ url: string; name: string; type: string; size: number }>
  >([]);

  function show(files: Array<File>) {
    for (const photo of photos) URL.revokeObjectURL(photo.url);
    photos = files.map((file) => ({
      url: URL.createObjectURL(file),
      name: file.name,
      type: file.type,
      size: file.size,
    }));
  }

  $effect(() => () => {
    for (const photo of photos) URL.revokeObjectURL(photo.url);
  });
</script>

<vstack spacing={12} alignment="leading">
  <button
    testid="pick-photos"
    variant="bordered"
    onclick={() => (picking = true)}
  >
    Choose up to three photos
    <photospicker
      bind:presented={picking}
      filter="images"
      maxcount={3}
      encoding="compatible"
      onpick={({ detail }) => show(detail)}
    />
  </button>
  <hstack spacing={8}>
    {#each photos as photo (photo.url)}
      <img
        testid="picked-photo"
        src={photo.url}
        downsample={96}
        fit="fill"
        width={96}
        height={96}
        radius={12}
      />
    {/each}
  </hstack>
  {#each photos as photo (photo.url)}
    <p testid="picked-info" font="caption" color="secondary">
      {photo.name}, {photo.type}, {Math.round(photo.size / 1024)} KB
    </p>
  {:else}
    <p color="secondary">No photos chosen yet</p>
  {/each}
</vstack>
