<script lang="ts">
  let tint: `#${string}` = $state("#ff9500");
</script>

<form>
  <input
    type="color"
    value={tint}
    oninput={(event) => (tint = event.currentTarget.value)}
  />
  <p>Color: {tint}</p>
</form>
