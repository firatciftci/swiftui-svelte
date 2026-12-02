<script lang="ts">
  let days: Array<string> = $state([]);
</script>

<form>
  <sn-date-picker value={days} onchange={(value) => (days = value)}>
    <p>Delivery days</p>
  </sn-date-picker>
  <p color="secondary">
    {days.length}
    {days.length === 1 ? "day" : "days"} picked
  </p>
</form>
