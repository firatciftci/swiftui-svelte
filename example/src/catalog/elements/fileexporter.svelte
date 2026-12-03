<script lang="ts">
  let notes = $state("Buy milk\nCall Sam");
  let name = $state("Notes");
  let file = $state<File | null>(null);
  let saving = $state(false);
  let saved = $state<string | null>(null);
  let error = $state<string | null>(null);

  function save() {
    file = new File([notes], "Notes.txt", { type: "text/plain" });
    saving = true;
  }
</script>

<vstack spacing={12} alignment="leading">
  <textarea testid="export-notes" bind:value={notes} height={88} />
  <input
    testid="export-name"
    placeholder="File name"
    autocorrect="off"
    bind:value={name}
  />
  <button testid="export-file" variant="bordered" onclick={save}>
    Save the notes as a file
    {#if file != null}
      <fileexporter
        bind:presented={saving}
        {file}
        filename={`${name}.txt`}
        onexport={({ detail: name }) => (saved = name)}
        onerror={({ detail: message }) => (error = message)}
      />
    {/if}
  </button>
  <p testid="export-result" font="caption" color="secondary">
    {saved == null ? "Not saved yet" : `Saved as ${saved}`}
  </p>
  {#if error != null}
    <p testid="export-error" color="red">{error}</p>
  {/if}
</vstack>
