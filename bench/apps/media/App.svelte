<script lang="ts">
  const captions = [
    "Harbor at dawn",
    "Market stalls",
    "Bridge in the rain",
    "Mountain trail",
    "Night train",
    "Orchard in bloom",
    "Lighthouse point",
    "Old town square",
    "Frozen lake",
    "Desert road",
    "Seaside cafe",
    "Forest creek",
  ];
  const photos = captions.map((caption, index) => ({
    index,
    caption,
    src: `media/photo-${String(index + 1).padStart(2, "0")}.png`,
  }));
  const rows = [0, 3, 6, 9].map((start) => photos.slice(start, start + 3));

  let path: Array<string | number> = $state([]);
  let isPlaying = $state(false);

  const current = $derived(
    path.length > 0 ? photos[Number(path[0])] : undefined,
  );

  function show(index: number): void {
    path = [(index + photos.length) % photos.length];
  }

  function close(): void {
    isPlaying = false;
    path = [];
  }

  $effect(() => {
    if (!isPlaying || current == null) return;
    const { index } = current;
    const timer = setTimeout(show, 2000, index + 1);
    return () => clearTimeout(timer);
  });
</script>

<sn-stack bind:path>
  <sn-screen title="Gallery">
    <scrollview>
      <vstack spacing={8} padding>
        {#each rows as row, r (r)}
          <hstack spacing={8}>
            {#each row as photo (photo.index)}
              <button
                testid="media.photo.{photo.index}"
                onclick={() => show(photo.index)}
              >
                <img
                  src={photo.src}
                  alt={photo.caption}
                  fit="fill"
                  height={80}
                />
              </button>
            {/each}
          </hstack>
        {/each}
      </vstack>
    </scrollview>
  </sn-screen>
  {#if current != null}
    <sn-screen title="Viewer" backbuttonhidden>
      <vstack spacing={12} padding>
        <img
          testid="media.viewer.image"
          src={current.src}
          alt={current.caption}
          fit="fit"
        />
        <p testid="media.viewer.caption">{current.caption}</p>
        <p testid="media.viewer.position">
          {current.index + 1} of {photos.length}
        </p>
        <p testid="media.viewer.state">{isPlaying ? "Playing" : "Paused"}</p>
        <hstack spacing={16}>
          <button
            testid="media.viewer.previous"
            onclick={() => show(current.index - 1)}
          >
            Previous
          </button>
          <button
            testid="media.viewer.play"
            onclick={() => (isPlaying = !isPlaying)}
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button
            testid="media.viewer.next"
            onclick={() => show(current.index + 1)}
          >
            Next
          </button>
        </hstack>
        <button testid="media.viewer.close" onclick={close}>Close</button>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>
