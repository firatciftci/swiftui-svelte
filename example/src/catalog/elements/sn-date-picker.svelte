<script lang="ts">
  let day = $state("");
  let days: Array<string> = $state([]);
</script>

<form>
  <sn-date-picker testid="pickup-calendar" bind:value={day}>
    <p>Pickup day</p>
  </sn-date-picker>
  <p testid="pickup-day" color="secondary">
    Pickup: {day === "" ? "none" : day}
  </p>
  <sn-date-picker
    testid="delivery-calendar"
    multiple
    value={days}
    onchange={({ detail: value }) => (days = value)}
  >
    <p>Delivery days</p>
  </sn-date-picker>
  <p testid="delivery-days" color="secondary">
    {days.length}
    {days.length === 1 ? "day" : "days"} picked
  </p>
</form>
