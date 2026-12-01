<script lang="ts">
  let open = $state(false);
  let cleared = $state(false);
  let renaming = $state(false);
  let album = $state("Lisbon");
  let draft = $state("");
</script>

<vstack spacing={12}>
  <btn variant="bordered" role="destructive" onclick={() => (open = true)}>
    Clear history
  </btn>
  {#if cleared}
    <txt color="secondary">History cleared</txt>
  {/if}
  <btn
    variant="bordered"
    onclick={() => {
      draft = album;
      renaming = true;
    }}
  >
    Rename album
  </btn>
  <txt color="secondary" testid="album-name">Album: {album}</txt>
</vstack>
{#if open}
  <alert title="Clear your history?" onpresentedchange={() => (open = false)}>
    <txt>This can't be undone.</txt>
    <btn role="cancel">Cancel</btn>
    <btn role="destructive" onclick={() => (cleared = true)}>Clear</btn>
  </alert>
{/if}
{#if renaming}
  <alert title="Rename the album" onpresentedchange={() => (renaming = false)}>
    <textfield placeholder="Album name" bind:value={draft} />
    <btn role="cancel">Cancel</btn>
    <btn onclick={() => (album = draft)}>Rename</btn>
  </alert>
{/if}
