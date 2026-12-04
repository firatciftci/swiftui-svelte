<script lang="ts">
  import { onDestroy } from "svelte";

  const { record }: { record: (text: string | undefined) => void } = $props();

  let link: HTMLElement | null | undefined = $state();

  onDestroy(() => {
    record(link?.textContent.trim());
  });
</script>

<sn-link testid="farewell" bind:this={link}>Farewell</sn-link>
