<script lang="ts">
  const folders = ["Documents", "Photos", "Music"];
  let path: Array<string | number> = $state([]);
</script>

<navstack bind:path>
  <screen title="Files">
    <list>
      {#each folders as folder (folder)}
        <navlink value={folder}>{folder}</navlink>
      {/each}
    </list>
  </screen>
  {#each path as folder, depth (depth)}
    <screen title={String(folder)}>
      {#if depth === 0}
        <list>
          <navlink value={`${folder} archive`}>Archive</navlink>
        </list>
      {:else}
        <txt padding
          >Each link you follow adds a level to the path, so you can go as deep
          as you like.</txt
        >
      {/if}
    </screen>
  {/each}
</navstack>
