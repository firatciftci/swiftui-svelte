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
      onpick={({ detail }) => read(detail)}
      onerror={({ detail: message }) => (error = message)}
    />
  </button>
  {#each files as file (file.name)}
    <vstack spacing={2} alignment="leading">
      <p testid="imported-name" font="headline">{file.name}</p>
      <p font="caption" color="secondary">{file.size} bytes</p>
      <p testid="imported-text">{file.text}</p>
    </vstack>
  {:else}
    <p color="secondary">No files opened yet</p>
  {/each}
  {#if error != null}
    <p color="red">{error}</p>
  {/if}
</vstack>
