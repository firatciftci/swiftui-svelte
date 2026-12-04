<script lang="ts">
  import type { Component } from "svelte";
  import { untrack } from "svelte";
  import type { RequestScope } from "../kit.svelte.ts";
  import { provideRequest } from "../kit.svelte.ts";
  import { appComponent } from "../renderer.ts";

  const { request }: { request: RequestScope } = $props();

  provideRequest(untrack(() => request));
  const App = appComponent() as Component | undefined;
</script>

{#if App != null}<App />{/if}
