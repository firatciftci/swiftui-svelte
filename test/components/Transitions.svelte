<script lang="ts">
  import { fade } from "svelte/transition";
  import { effects, state as shared } from "./state.svelte.ts";
</script>

{#if shared.show}
  <vstack
    testid="card"
    transition="opacity"
    onintroend={() => effects.push("card in")}
    onoutroend={() => effects.push("card out")}
  >
    <p>card</p>
  </vstack>
  <vstack
    testid="faded"
    transition:fade
    onoutroend={() => effects.push("faded out")}
  >
    <p>faded</p>
  </vstack>
  <p testid="plain" onoutroend={() => effects.push("plain out")}>plain</p>
{/if}
