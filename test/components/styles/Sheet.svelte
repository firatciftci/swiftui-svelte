<script lang="ts">
  import { styled } from "./state.svelte.ts";
</script>

<vstack class="card" testid="card">
  <txt testid="inside" class={styled.highlighted ? "title" : undefined}
    >Inside</txt
  >
  <button testid="button" class="action">Go</button>
</vstack>
<txt testid="outside">Outside</txt>

<style>
  .card {
    padding: 8px 16px;
    background: #eeeeee;
    border-radius: 12px;
  }
  .card txt {
    color: #0000ff;
  }
  .card > .action:hover {
    opacity: 0.5;
  }
  .title {
    font-weight: bold;
  }
  @media (prefers-color-scheme: dark) {
    .card {
      background: #222222;
    }
  }
</style>
