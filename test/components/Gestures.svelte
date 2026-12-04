<script lang="ts">
  let taps = $state(0);
  let start = 0;
  let drag = $state(0);
  let scale = $state(1);
  const gestures: Array<string> = $state([]);
</script>

<div
  testid="canvas"
  ios:tap-count={2}
  pressed={{ "ios:color-multiply": "gray", opacity: 0.5 }}
  onclick={() => taps++}
  onpointerdown={(event) => (start = event.clientX)}
  onpointerup={() => (start = 0)}
  onpointermove={(event) => (drag = event.clientX - start)}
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
</div>
