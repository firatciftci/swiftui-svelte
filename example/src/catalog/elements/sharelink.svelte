<script lang="ts">
  const notes = new File(["Buy milk\nCall Sam"], "Notes.txt", {
    type: "text/plain",
  });
  const swatch = new File(
    [
      Uint8Array.from(
        atob(
          "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR42mP4P5WBJMQwqmFUw/DVAADGVZQQuhZ5CgAAAABJRU5ErkJggg==",
        ),
        (character) => character.codePointAt(0) ?? 0,
      ),
    ],
    "Swatch.png",
    { type: "image/png" },
  );
</script>

<vstack spacing={16} alignment="leading">
  <sharelink
    item="https://svelte.dev"
    subject="Svelte"
    message="Have a look at Svelte."
  >
    <labelview title="Share Svelte" symbol="square.and.arrow.up" />
  </sharelink>
  <sharelink
    testid="share-preview"
    item="https://svelte.dev"
    preview={{ title: "Svelte, in orange", image: swatch }}
    title="Share Svelte with a preview"
  />
  <sharelink testid="share-notes" item={notes} title="Share the notes" />
  <sharelink
    testid="share-all"
    item={[notes, swatch, "https://svelte.dev"]}
    title="Share the notes, the swatch, and the link"
  />
</vstack>
