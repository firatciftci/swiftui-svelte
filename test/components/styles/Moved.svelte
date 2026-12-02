<script lang="ts">
  import { styled } from "./state.svelte.ts";
</script>

<vstack class={styled.inCard ? "card" : "plain"} testid="wrapper">
  <p testid="label">Label</p>
</vstack>

<style>
  .card p {
    color: #0000ff;
  }
</style>
