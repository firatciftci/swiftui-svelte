<script lang="ts">
  const folders = ["Documents", "Photos", "Music"];
  let path: Array<string | number> = $state([]);
</script>

<sn-stack bind:path>
  <sn-screen title="Files">
    <sn-list>
      {#each folders as folder (folder)}
        <sn-link value={folder}>{folder}</sn-link>
      {/each}
    </sn-list>
  </sn-screen>
  {#each path as folder, depth (depth)}
    <sn-screen title={String(folder)}>
      {#if depth === 0}
        <sn-list>
          <sn-link value={`${folder} archive`}>Archive</sn-link>
        </sn-list>
      {:else}
        <p padding>
          Each link you follow adds a level to the path, so you can go as deep
          as you like.
        </p>
      {/if}
    </sn-screen>
  {/each}
</sn-stack>
