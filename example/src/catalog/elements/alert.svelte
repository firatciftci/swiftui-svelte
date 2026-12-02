<script lang="ts">
  let open = $state(false);
  let cleared = $state(false);
  let renaming = $state(false);
  let album = $state("Lisbon");
  let draft = $state("");
</script>

<vstack spacing={12}>
  <button variant="bordered" role="destructive" onclick={() => (open = true)}>
    Clear history
  </button>
  {#if cleared}
    <p color="secondary">History cleared</p>
  {/if}
  <button
    variant="bordered"
    onclick={() => {
      draft = album;
      renaming = true;
    }}
  >
    Rename album
  </button>
  <p color="secondary" testid="album-name">Album: {album}</p>
</vstack>
{#if open}
  <alert title="Clear your history?" onpresentedchange={() => (open = false)}>
    <p>This can't be undone.</p>
    <button role="cancel">Cancel</button>
    <button role="destructive" onclick={() => (cleared = true)}>Clear</button>
  </alert>
{/if}
{#if renaming}
  <alert title="Rename the album" onpresentedchange={() => (renaming = false)}>
    <input placeholder="Album name" bind:value={draft} />
    <button role="cancel">Cancel</button>
    <button onclick={() => (album = draft)}>Rename</button>
  </alert>
{/if}
