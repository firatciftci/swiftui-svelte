<script lang="ts">
  let days: Array<string> = $state([]);
</script>

<formview>
  <sn-date-picker value={days} onchange={(value) => (days = value)}>
    <txt>Delivery days</txt>
  </sn-date-picker>
  <txt color="secondary">
    {days.length}
    {days.length === 1 ? "day" : "days"} picked
  </txt>
</formview>
