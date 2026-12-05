<script lang="ts">
  import { styled } from "./state.svelte.ts";
</script>

<div class={styled.inCard ? "card" : "plain"} testid="wrapper">
  <p testid="label">Label</p>
</div>

<style>
  .card p {
    color: #0000ff;
  }
</style>
