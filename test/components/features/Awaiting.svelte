<script lang="ts">
  const { fails = false }: { fails?: boolean } = $props();

  const value = new Promise<string>((resolve, reject) => {
    setTimeout(() => {
      if (fails) reject(new Error("Offline"));
      else resolve("Loaded");
    }, 1);
  });
</script>

{#await value}
  <p testid="await">Loading</p>
{:then text}
  <p testid="await">{text}</p>
{:catch error}
  <p testid="await">{error instanceof Error ? error.message : "Failed"}</p>
{/await}
