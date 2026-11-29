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
  <txt testid="await">Loading</txt>
{:then text}
  <txt testid="await">{text}</txt>
{:catch error}
  <txt testid="await">{error instanceof Error ? error.message : "Failed"}</txt>
{/await}
