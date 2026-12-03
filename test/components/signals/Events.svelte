<script lang="ts">
  let x = $state(0);
  let y = $state(0);
</script>

<zstack
  testid="card"
  ondrag={({ detail: event }) => {
    x = event.phase === "ended" ? 0 : event.translation.x;
    y = event.phase === "ended" ? 0 : event.translation.y;
  }}
  offset={{ x, y }}
  rotation={x / 20}
  opacity={1 - Math.min(Math.abs(x) / 300, 0.6)}
></zstack>
