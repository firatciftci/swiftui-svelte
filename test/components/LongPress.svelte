<script lang="ts">
  import { longpress } from "@sveltenative/swiftui/gestures";

  let presses = $state(0);
  let at = $state(0);
</script>

<p
  testid="card"
  {@attach longpress(
    (event) => {
      presses += 1;
      at = event.offsetX;
    },
    { duration: 300 },
  )}
>
  Presses {presses} at {at}
</p>
<p testid="other" {@attach longpress(() => {}, { duration: 300 })}>Other</p>
