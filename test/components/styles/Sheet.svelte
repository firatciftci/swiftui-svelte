<script lang="ts">
  import { styled } from "./state.svelte.ts";
</script>

<div class="flex flex-col items-center gap-0.5 w-fit card" testid="card">
  <p testid="inside" class={styled.highlighted ? "title" : undefined}>Inside</p>
  <button testid="button" class="action">Go</button>
</div>
<p testid="outside">Outside</p>

<style>
  .card {
    padding: 8px 16px;
    background: #eeeeee;
    border-radius: 12px;
  }
  .card p {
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
