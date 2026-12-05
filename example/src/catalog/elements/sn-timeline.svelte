<script lang="ts">
  let paused = $state(false);
</script>

<div class="flex flex-col items-center gap-5 w-full p-4">
  <sn-timeline {paused}>
    <time
      date="omitted"
      time="standard"
      font="largeTitle"
      weight="semibold"
      monospaceddigit
      testid="clock"
    />
  </sn-timeline>
  <sn-timeline schedule="everyminute">
    <time date="long" color="secondary" />
  </sn-timeline>
  <label class="w-full"
    ><input
      type="checkbox"
      checked={paused}
      onchange={(event) => (paused = event.currentTarget.checked)}
    />Pause the clock</label
  >
</div>
