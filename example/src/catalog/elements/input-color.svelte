<script lang="ts">
  let tint: `#${string}` = $state("#ff9500");
</script>

<form>
  <input
    type="color"
    aria-label="Color"
    value={tint}
    oninput={(event) => (tint = event.currentTarget.value)}
  />
  <p>Color: {tint}</p>
</form>
