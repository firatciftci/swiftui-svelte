<script lang="ts">
  let x = $state(0);
  let y = $state(0);
  let start: { x: number; y: number } | null = null;
</script>

<div
  testid="card"
  onpointerdown={(event) => (start = { x: event.clientX, y: event.clientY })}
  onpointermove={(event) => {
    if (start == null) return;
    x = event.clientX - start.x;
    y = event.clientY - start.y;
  }}
  onpointerup={() => {
    start = null;
    x = 0;
    y = 0;
  }}
  offset={{ x, y }}
  rotation={x / 20}
  opacity={1 - Math.min(Math.abs(x) / 300, 0.6)}
></div>
