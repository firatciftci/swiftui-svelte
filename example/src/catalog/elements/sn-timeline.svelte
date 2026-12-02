<script lang="ts">
  let paused = $state(false);
</script>

<vstack spacing={20} padding>
  <sn-timeline {paused}>
    <datetext
      date="omitted"
      time="standard"
      font="largeTitle"
      weight="semibold"
      monospaceddigit
      testid="clock"
    />
  </sn-timeline>
  <sn-timeline schedule="everyminute">
    <datetext date="long" color="secondary" />
  </sn-timeline>
  <toggle checked={paused} onchange={(next) => (paused = next)}
    >Pause the clock</toggle
  >
</vstack>
