<script lang="ts">
  let paused = $state(false);
</script>

<vstack spacing={20} padding>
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
  <label
    ><input
      type="checkbox"
      checked={paused}
      onchange={(event) => (paused = event.currentTarget.checked)}
    />Pause the clock</label
  >
</vstack>
