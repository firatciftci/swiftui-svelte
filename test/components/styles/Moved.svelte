<script lang="ts">
  import { styled } from "./state.svelte.ts";
</script>

<vstack class={styled.inCard ? "card" : "plain"} testid="wrapper">
  <txt testid="label">Label</txt>
</vstack>

<style>
  .card txt {
    color: #0000ff;
  }
</style>
