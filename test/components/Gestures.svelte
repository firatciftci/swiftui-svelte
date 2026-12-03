<script lang="ts">
  import type { DragValue } from "@sveltenative/swiftui";

  let taps = $state(0);
  let drag = $state<DragValue | null>(null);
  let scale = $state(1);
</script>

<zstack
  testid="canvas"
  tapcount={2}
  onclick={() => taps++}
  onlongpress={() => (taps = 0)}
  ondrag={({ detail: event }) => (drag = event)}
  onmagnify={({ detail: event }) => (scale = event.magnification)}
>
  <p>Taps {taps}</p>
  <p>Drag {drag?.translation.x ?? 0}</p>
  <p>Scale {scale}</p>
</zstack>
