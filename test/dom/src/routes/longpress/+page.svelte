<script lang="ts">
  import { longpress } from "@sveltenative/swiftui/gestures";
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "Hold";

  let clicks = $state(0);
  let presses = $state(0);
  let captured = $state(0);
</script>

<button
  testid="card"
  type="button"
  onclick={() => (clicks += 1)}
  onpointermove={(event) => {
    if (event.clientY > event.currentTarget.getBoundingClientRect().bottom)
      captured += 1;
  }}
  {@attach longpress(() => (presses += 1))}
>
  Hold
</button>
<p testid="result">
  Clicks {clicks}, presses {presses}, captured {captured > 0}
</p>
