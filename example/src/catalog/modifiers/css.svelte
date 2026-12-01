<script lang="ts">
  let width = $state(120);
</script>

<vstack class="card" testid="css-card">
  <txt class="title">Styled by a style block</txt>
  <txt testid="css-descendant">A descendant selector colors this text</txt>
  <btn class="action" onclick={() => {}}>Hover or press</btn>
</vstack>
<txt
  testid="css-attribute"
  style="padding: 8px; background-color: lavender; border-radius: 8px"
>
  Styled by a style attribute
</txt>
<slider min={60} max={240} value={width} oninput={(value) => (width = value)}>
  <txt>Bar width</txt>
</slider>
<vstack
  testid="css-bar"
  style="height: 8px; background-color: #0284c7; border-radius: 4px"
  style:width="{width}px"
></vstack>
<txt class="caption">The bar's width changes with the slider</txt>

<style>
  .card {
    padding: 12px 16px;
    background: #f4f4f5;
    border-radius: 12px;
  }

  .card txt {
    color: #3f3f46;
  }

  .title {
    font-weight: bold;
  }

  .card > .action:active {
    opacity: 0.6;
  }

  .caption {
    font-size: 12px;
    color: gray;
  }

  @media (prefers-color-scheme: dark) {
    .card {
      background: #27272a;
    }

    .card txt {
      color: #e4e4e7;
    }
  }
</style>
