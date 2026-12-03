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
    oninput={(event) => (day = event.currentTarget.value)}
  />
  <input
    type="datetime-local"
    value={meeting}
    oninput={(event) => (meeting = event.currentTarget.value)}
  />
  <input
    type="time"
    value={alarm}
    oninput={(event) => (alarm = event.currentTarget.value)}
  />
  <input
    testid="month-picker"
    type="month"
    value={month}
    oninput={(event) => (month = event.currentTarget.value)}
  />
  <input
    type="week"
    value={week}
    oninput={(event) => (week = event.currentTarget.value)}
  />
  <p>Picked {day}, {meeting}, {alarm}, {month}, {week}</p>
</form>
