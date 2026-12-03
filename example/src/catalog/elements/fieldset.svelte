<script lang="ts">
  let locked = $state(false);
  let city = $state("");
</script>

<form>
  <fieldset disabled={locked}>
    <legend>Address</legend>
    <input
      placeholder="City"
      value={city}
      oninput={(value: string) => (city = value)}
    />
  </fieldset>
  <label
    ><input
      type="checkbox"
      checked={locked}
      onchange={(next: boolean) => (locked = next)}
    />Lock the address</label
  >
</form>
