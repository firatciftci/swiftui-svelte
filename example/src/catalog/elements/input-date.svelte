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
    aria-label="Day"
    min="2026-01-01"
    max="2027-12-31"
    value={day}
    oninput={(event) => (day = event.currentTarget.value)}
  />
  <input
    type="datetime-local"
    aria-label="Meeting"
    value={meeting}
    oninput={(event) => (meeting = event.currentTarget.value)}
  />
  <input
    type="time"
    aria-label="Alarm"
    value={alarm}
    oninput={(event) => (alarm = event.currentTarget.value)}
  />
  <input
    testid="month-picker"
    type="month"
    aria-label="Month"
    value={month}
    oninput={(event) => (month = event.currentTarget.value)}
  />
  <input
    type="week"
    aria-label="Week"
    value={week}
    oninput={(event) => (week = event.currentTarget.value)}
  />
  <p>Picked {day}, {meeting}, {alarm}, {month}, {week}</p>
</form>
