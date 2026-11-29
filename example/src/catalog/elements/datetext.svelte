<script lang="ts">
  const opened = new Date();
  const launch = new Date(Date.UTC(2026, 5, 8, 17));
  const start = new Date(opened.getTime() + 2 * 60 * 60 * 1000);
</script>

<formview>
  <labeledcontent title="Launch">
    <datetext value={launch} date="long" />
  </labeledcontent>
  <labeledcontent title="Opened">
    <datetext value={opened} style="relative" />
  </labeledcontent>
  <labeledcontent title="Starts in">
    <datetext value={start} style="relative" />
  </labeledcontent>
  <labeledcontent title="Time on this page">
    <datetext value={opened} style="timer" monospaceddigit />
  </labeledcontent>
</formview>
