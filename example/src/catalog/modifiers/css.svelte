<script lang="ts">
  let width = $state(120);
</script>

<div class="flex flex-col items-center gap-0.5 w-fit card">
  <p class="title">Styled by a style block</p>
  <p>A descendant selector colors this text</p>
  <button class="action" onclick={() => {}}>Hover or press</button>
</div>
<p
  style="padding: 8px; background-color: lavender; border-radius: 8px; color: black"
>
  Styled by a style attribute
</p>
<input
  type="range"
  aria-label="Bar width"
  min={60}
  max={240}
  value={width}
  oninput={(event) => (width = event.currentTarget.valueAsNumber)}
/>
<p>Bar width</p>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  aria-hidden="true"
  style="height: 8px; background-color: #0284c7; border-radius: 4px"
  style:width="{width}px"
></div>
<p class="caption">The bar's width changes with the slider</p>

<style>
  .card {
    padding: 12px 16px;
    background: #f4f4f5;
    border-radius: 12px;
  }

  .card p {
    color: #3f3f46;
  }

  .title {
    font-weight: bold;
  }

  .card > .action:active {
    opacity: 0.6;
  }

  .caption {
    font-size: calc(12px * fontScale());
    color: #6c6c70;
  }

  @media (prefers-color-scheme: dark) {
    .card {
      background: #27272a;
    }

    .card p {
      color: #e4e4e7;
    }

    .caption {
      color: #98989f;
    }
  }
</style>
