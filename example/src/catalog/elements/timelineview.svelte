<script lang="ts">
  let paused = $state(false);
</script>

<vstack spacing={20} padding>
  <timelineview {paused}>
    <datetext
      date="omitted"
      time="standard"
      font="largeTitle"
      weight="semibold"
      monospaceddigit
      testid="clock"
    />
  </timelineview>
  <timelineview schedule="everyminute">
    <datetext date="long" color="secondary" />
  </timelineview>
  <toggle checked={paused} onchange={(next) => (paused = next)}
    >Pause the clock</toggle
  >
</vstack>
