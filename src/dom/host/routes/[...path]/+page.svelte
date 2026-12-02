<script lang="ts">
  import "virtual:sveltenative/entry";
  import "virtual:sveltenative/styles";
  import type { Component } from "svelte";
  import { onMount, untrack } from "svelte";
  import type { Prepared } from "../../../kit.svelte.ts";
  import { router } from "../../../../kit/client.svelte.ts";
  import { syncEnvironment } from "../../../environment.ts";
  import { adopt } from "../../../kit.svelte.ts";
  import { presentDialogs } from "../../../presentation.ts";
  import { appComponent } from "../../../renderer.ts";

  const { data }: { data: { prepared: Prepared } } = $props();

  adopt(untrack(() => data.prepared));
  const App = appComponent() as Component | undefined;
  onMount(() => {
    syncEnvironment();
    presentDialogs();
  });
</script>

<div class="sn-app">
  {#if App != null}<App />{/if}
</div>

<svelte:head>
  {#if router.top?.screen.title}<title>{router.top.screen.title}</title>{/if}
</svelte:head>
