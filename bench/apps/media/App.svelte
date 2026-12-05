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

  let path: Array<string | number> = $state([]);
  let isPlaying = $state(false);
  let timer: ReturnType<typeof setInterval> | undefined;

  const current = $derived(
    path.length > 0 ? photos[Number(path[0])] : undefined,
  );

  function show(index: number): void {
    path = [(index + photos.length) % photos.length];
  }

  function play(on: boolean): void {
    clearInterval(timer);
    isPlaying = on;
    if (on) timer = setInterval(() => show(Number(path[0]) + 1), 2000);
  }

  function close(): void {
    play(false);
    path = [];
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Gallery">
    <div
      style="overflow-y: auto; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 16px"
    >
      {#each photos as photo (photo.index)}
        <button
          testid="media.photo.{photo.index}"
          aria-label={photo.caption}
          onclick={() => show(photo.index)}
        >
          <img src={photo.src} alt="" fit="fill" height={80} />
        </button>
      {/each}
    </div>
  </sn-screen>
  {#if current != null}
    <sn-screen title="Viewer" titledisplaymode="inline" backbuttonhidden>
      <div
        style="display: flex; flex-direction: column; align-items: center; gap: 12px; width: fit-content; padding: 16px"
      >
        <img
          testid="media.viewer.image"
          src={current.src}
          alt={current.caption}
        />
        <p testid="media.viewer.caption" font="headline">{current.caption}</p>
        <p testid="media.viewer.position" color="secondary">
          {current.index + 1} of {photos.length}
        </p>
        <p testid="media.viewer.state">{isPlaying ? "Playing" : "Paused"}</p>
        <div
          style="display: flex; align-items: center; gap: 16px; width: fit-content"
        >
          <button
            testid="media.viewer.previous"
            onclick={() => show(current.index - 1)}
          >
            Previous
          </button>
          <button testid="media.viewer.play" onclick={() => play(!isPlaying)}>
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button
            testid="media.viewer.next"
            onclick={() => show(current.index + 1)}
          >
            Next
          </button>
        </div>
        <button testid="media.viewer.close" onclick={close}>Close</button>
      </div>
    </sn-screen>
  {/if}
</sn-stack>
