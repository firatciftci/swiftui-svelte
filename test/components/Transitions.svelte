<script lang="ts">
  import { fade } from "svelte/transition";
  import { effects, state as shared } from "./state.svelte.ts";
</script>

{#if shared.show}
  <div
    class="flex flex-col items-center gap-0.5 w-fit"
    testid="card"
    transition="opacity"
    onintroend={() => effects.push("card in")}
    onoutroend={() => effects.push("card out")}
  >
    <p>card</p>
  </div>
  <div
    class="flex flex-col items-center gap-0.5 w-fit"
    testid="faded"
    transition:fade
    onoutroend={() => effects.push("faded out")}
  >
    <p>faded</p>
  </div>
  <p testid="plain" onoutroend={() => effects.push("plain out")}>plain</p>
{/if}
