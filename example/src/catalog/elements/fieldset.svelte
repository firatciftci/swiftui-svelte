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
      oninput={(event) => (city = event.currentTarget.value)}
    />
  </fieldset>
  <label
    ><input
      type="checkbox"
      checked={locked}
      onchange={(event) => (locked = event.currentTarget.checked)}
    />Lock the address</label
  >
</form>
