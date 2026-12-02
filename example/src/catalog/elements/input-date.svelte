<script lang="ts">
  let day = $state("2026-12-01");
  let meeting = $state("2026-12-01T09:30");
  let alarm = $state("07:00");
  let month = $state("2026-12");
  let week = $state("2026-W49");
</script>

<form>
  <input
    type="date"
    min="2026-01-01"
    max="2027-12-31"
    value={day}
    oninput={(value: string) => (day = value)}
  />
  <input
    type="datetime-local"
    value={meeting}
    oninput={(value: string) => (meeting = value)}
  />
  <input
    type="time"
    step={300}
    value={alarm}
    oninput={(value: string) => (alarm = value)}
  />
  <input
    type="month"
    value={month}
    oninput={(value: string) => (month = value)}
  />
  <input type="week" value={week} oninput={(value: string) => (week = value)} />
  <p>Picked {day}, {meeting}, {alarm}, {month}, {week}</p>
</form>
