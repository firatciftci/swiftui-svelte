<script lang="ts">
  let taps = $state(0);
  let start = 0;
  let drag = $state(0);
  let scale = $state(1);
  const gestures: Array<string> = $state([]);
</script>

<zstack
  testid="canvas"
  tapcount={2}
  onclick={() => taps++}
  onlongpress={() => (taps = 0)}
  onpointerdown={(event) => (start = event.offsetX)}
  onpointerup={() => (start = 0)}
  onpointermove={(event) => (drag = event.offsetX - start)}
  ongesturestart={(event) => gestures.push(event.type)}
  ongesturechange={(event) => gestures.push(event.type)}
  ongestureend={(event) => {
    gestures.push(event.type);
    scale = event.scale;
  }}
>
  <p>Taps {taps}</p>
  <p>Drag {drag}</p>
  <p>Scale {scale}</p>
  <p>{gestures.join(" ")}</p>
</zstack>
