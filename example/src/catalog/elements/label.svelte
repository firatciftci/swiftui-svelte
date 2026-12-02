<script lang="ts">
  let width = $state(40);
  let wifi = $state(true);
</script>

<form>
  <label>Width <output>{width}</output></label>
  <input
    id="width"
    type="range"
    min={0}
    max={100}
    value={width}
    oninput={(value: number) => (width = value)}
  />
  <label for="wifi"
    ><input
      id="wifi"
      type="checkbox"
      checked={wifi}
      onchange={(next: boolean) => (wifi = next)}
    />Wi-Fi</label
  >
  <label>Nickname <input placeholder="Your nickname" /></label>
  <label>Version <output>1.2</output></label>
</form>
