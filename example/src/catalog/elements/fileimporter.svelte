<script lang="ts">
  let picking = $state(false);
  let error = $state<string | null>(null);
  let files = $state<Array<{ name: string; size: number; text: string }>>([]);

  async function read(picked: Array<File>) {
    error = null;
    files = await Promise.all(
      picked.map(async (file) => ({
        name: file.name,
        size: file.size,
        text: await file.slice(0, 120).text(),
      })),
    );
  }
</script>

<vstack spacing={12} alignment="leading">
  <button
    testid="import-files"
    variant="bordered"
    onclick={() => (picking = true)}
  >
    Open text files
    <fileimporter
      bind:presented={picking}
      accept={["text/plain", ".csv", "application/json"]}
      multiple
      onpick={read}
      onerror={(message) => (error = message)}
    />
  </button>
  {#each files as file (file.name)}
    <vstack spacing={2} alignment="leading">
      <txt testid="imported-name" font="headline">{file.name}</txt>
      <txt font="caption" color="secondary">{file.size} bytes</txt>
      <txt testid="imported-text">{file.text}</txt>
    </vstack>
  {:else}
    <txt color="secondary">No files opened yet</txt>
  {/each}
  {#if error != null}
    <txt color="red">{error}</txt>
  {/if}
</vstack>
