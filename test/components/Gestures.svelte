<script lang="ts">
  let taps = $state(0);
  let start = 0;
  let drag = $state(0);
  let scale = $state(1);
</script>

<zstack
  testid="canvas"
  tapcount={2}
  onclick={() => taps++}
  onlongpress={() => (taps = 0)}
  onpointerdown={(event) => (start = event.offsetX)}
  onpointerup={() => (start = 0)}
  onpointermove={(event) => (drag = event.offsetX - start)}
  onmagnify={({ detail: event }) => (scale = event.magnification)}
>
  <p>Taps {taps}</p>
  <p>Drag {drag}</p>
  <p>Scale {scale}</p>
</zstack>
