<script lang="ts">
  let photos = $state<
    Array<{ url: string; name: string; type: string; size: number }>
  >([]);
  let canceled = $state(0);
  let documents = $state<FileList | null>(null);
  let notes = $state("Buy milk\nCall Sam");
  let name = $state("Notes");
  let saved = $state("Not saved yet");

  function show(files: FileList) {
    for (const photo of photos) URL.revokeObjectURL(photo.url);
    photos = Array.from(files, (file) => ({
      url: URL.createObjectURL(file),
      name: file.name,
      type: file.type,
      size: file.size,
    }));
  }

  async function save() {
    try {
      const handle = await showSaveFilePicker({
        suggestedName: name,
        types: [{ description: "Text", accept: { "text/plain": [".txt"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(notes);
      await writable.close();
      saved = `Saved as ${handle.name}`;
    } catch (error) {
      saved =
        error instanceof DOMException && error.name === "AbortError"
          ? "Canceled"
          : String(error);
    }
  }

  $effect(() => () => {
    for (const photo of photos) URL.revokeObjectURL(photo.url);
  });
</script>

<form>
  <div class="flex flex-col items-start gap-3 w-full">
    <input
      class="w-full"
      testid="pick-photos"
      type="file"
      accept="image/*"
      multiple
      onchange={(event) => show(event.currentTarget.files)}
      oncancel={() => (canceled += 1)}
    />
    <p testid="photos-canceled" font="caption" color="secondary">
      Canceled {canceled} times
    </p>
    <div class="flex items-center gap-2 w-fit">
      {#each photos as photo (photo.url)}
        <img
          testid="picked-photo"
          src={photo.url}
          downsample={96}
          fit="fill"
          width={96}
          height={96}
          radius={12}
          alt={photo.name}
        />
      {/each}
    </div>
    {#each photos as photo (photo.url)}
      <p testid="picked-info" font="caption" color="secondary">
        {photo.name}, {photo.type}, {Math.round(photo.size / 1024)} KB
      </p>
    {/each}
  </div>
  <div class="flex flex-col items-start gap-3 w-full">
    <input
      class="w-full"
      testid="import-files"
      type="file"
      accept="text/plain,.csv,application/json"
      multiple
      bind:files={documents}
    />
    {#each documents ?? [] as file (file.name)}
      <div class="flex flex-col items-start gap-0.5 w-fit">
        <p testid="imported-name" font="headline">{file.name}</p>
        {#await file.slice(0, 120).text() then text}
          <p testid="imported-text">{text}</p>
        {/await}
      </div>
    {/each}
  </div>
  <div class="flex flex-col items-start gap-3 w-full">
    <textarea
      class="w-full"
      testid="export-notes"
      aria-label="Notes"
      bind:value={notes}
      height={88}
    />
    <input
      class="w-full"
      testid="export-name"
      placeholder="File name"
      autocorrect="off"
      bind:value={name}
    />
    <button testid="export-file" type="button" onclick={save}>
      Save the notes as a file
    </button>
    <p testid="export-result" font="caption" color="secondary">{saved}</p>
  </div>
</form>
