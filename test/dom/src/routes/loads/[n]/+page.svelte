<script lang="ts">
  import { untrack } from "svelte";
  import type { PageProps } from "@sveltenative/core/kit";
  import { useScreen } from "@sveltenative/core/kit";
  import {
    invalidate,
    invalidateAll,
    preloadData,
  } from "@sveltenative/core/kit/navigation";

  const {
    data,
  }: PageProps<{ n: string }, { n: number; runs: number; where: string }> =
    $props();
  const screen = useScreen();
  screen.title = untrack(() => `Load ${String(data.n)}`);
  const next = $derived(`/loads/${String(data.n + 1)}`);

  let preloaded = $state("");

  async function preload(): Promise<void> {
    const result = await preloadData(next);
    preloaded =
      result.type === "loaded"
        ? `${String(result.status)}: ${String(result.data.n)}`
        : result.location;
  }
</script>

<p testid="loaded">Load {data.n}, run {data.runs} in the {data.where}</p>
<button testid="invalidate" onclick={() => invalidate("app:loads")}
  >Invalidate</button
>
<button testid="invalidate-all" onclick={() => invalidateAll()}
  >Invalidate All</button
>
<button testid="preload" onclick={preload}>Preload</button>
<p testid="preloaded">{preloaded}</p>
<a href={next}>Next</a>
<a href="/latest">Latest</a>
<a href="/broken">Broken</a>
