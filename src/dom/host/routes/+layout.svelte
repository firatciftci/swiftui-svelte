<script lang="ts">
  import "../../storage.ts";
  import "virtual:sveltenative/entry";
  import "virtual:sveltenative/styles";
  import { onMount } from "svelte";
  import type { RequestScope } from "../../kit.svelte.ts";
  import { environment, observeEnvironment } from "../../../web/environment.ts";
  import { syncEnvironment } from "../../environment.ts";
  import Scope from "../Scope.svelte";

  const { data }: { data: { request: RequestScope } } = $props();
  const top = $derived(data.request.router.top);

  let isDark = $state(false);

  onMount(() => {
    const stop = observeEnvironment(() => {
      isDark = environment.colorScheme === "dark";
    });
    syncEnvironment();
    isDark = environment.colorScheme === "dark";
    return stop;
  });
</script>

<main class={["sn-app", { dark: isDark }]}>
  <Scope request={data.request} />
</main>

<svelte:head>
  {#if top?.screen.title}<title>{top.screen.title}</title>{/if}
</svelte:head>
