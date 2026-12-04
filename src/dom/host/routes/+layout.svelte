<script lang="ts">
  import "../../storage.ts";
  import "virtual:sveltenative/entry";
  import "virtual:sveltenative/styles";
  import { onMount } from "svelte";
  import type { RequestScope } from "../../kit.svelte.ts";
  import { syncEnvironment } from "../../environment.ts";
  import Scope from "../Scope.svelte";

  const { data }: { data: { request: RequestScope } } = $props();
  const top = $derived(data.request.router.top);

  onMount(syncEnvironment);
</script>

<div class="sn-app">
  <Scope request={data.request} />
</div>

<svelte:head>
  {#if top?.screen.title}<title>{top.screen.title}</title>{/if}
</svelte:head>
