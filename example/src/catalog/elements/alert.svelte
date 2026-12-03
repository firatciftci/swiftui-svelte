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
    <txt color="secondary">History cleared</txt>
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
  <txt color="secondary" testid="album-name">Album: {album}</txt>
</vstack>
{#if open}
  <alert title="Clear your history?" onpresentedchange={() => (open = false)}>
    <txt>This can't be undone.</txt>
    <button role="cancel">Cancel</button>
    <button role="destructive" onclick={() => (cleared = true)}>Clear</button>
  </alert>
{/if}
{#if renaming}
  <alert title="Rename the album" onpresentedchange={() => (renaming = false)}>
    <textfield placeholder="Album name" bind:value={draft} />
    <button role="cancel">Cancel</button>
    <button onclick={() => (album = draft)}>Rename</button>
  </alert>
{/if}
