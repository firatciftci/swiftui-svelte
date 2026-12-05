<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Timeline";

  let paused = $state(false);
  let runs = 0;
  let element: HTMLElement | undefined = $state();

  function count(): string {
    runs += 1;
    Object.assign(globalThis, { timelineRuns: runs });
    return "";
  }

  $effect(() => {
    Object.assign(globalThis, { timelineElement: element });
  });
</script>

<div class="flex flex-col items-start gap-3 w-fit">
  <sn-timeline {paused} testid="seconds" bind:this={element}>
    <time
      testid="clock"
      date="omitted"
      time="standard"
      monospaceddigit
      color="red"
    />
    <time testid="fixed" datetime="2026-03-10T09:30:00Z" style="date" />
    <span>{count()}</span>
  </sn-timeline>
  <sn-timeline schedule="everyminute">
    <time testid="minute" date="omitted" />
  </sn-timeline>
  <sn-timeline schedule={{ periodic: 5 }}>
    <time testid="five" date="omitted" time="standard" />
  </sn-timeline>
  <sn-timeline schedule={{ periodic: -3 }}>
    <time testid="hostile" date="omitted" time="standard" />
  </sn-timeline>
  <sn-timeline schedule="animation" {paused}>
    <time testid="frame" date="omitted" time="standard" />
  </sn-timeline>
  <time testid="timer" datetime="2026-03-10T11:58:55Z" style="timer" />
  <time testid="drawn" date="omitted" time="standard" />
  <time
    testid="malformed"
    datetime="2026-02-30T25:00:00Z"
    date="long"
    time={"bogus" as "standard"}
  />
  <button testid="pause" onclick={() => (paused = !paused)}>Pause</button>
</div>
