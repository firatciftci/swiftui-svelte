<script lang="ts">
  import { styled } from "./state.svelte.ts";

  const { padding }: { padding?: number } = $props();
</script>

<vstack
  testid="fixed"
  class="card"
  style="padding: 4px; background-color: #ff0000"
></vstack>
<vstack
  testid="dynamic"
  style="width: {styled.width}px"
  style:opacity={styled.faded ? 0.5 : undefined}
></vstack>
<vstack testid="explicit" style="padding: 4px" {padding}></vstack>
<p>Plain <span testid="span" style="color: red">red</span></p>
<vstack
  testid="safe"
  style="padding-top: calc(env(safe-area-inset-top) + 8px); padding-bottom: env(safe-area-inset-bottom); padding-right: env(safe-area-inset-right)"
></vstack>
<p testid="first" style="reading-order: -2">Read first</p>

<style>
  .card {
    padding: 20px;
    color: #00ff00;
  }
</style>
