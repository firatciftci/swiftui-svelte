<script lang="ts">
  let wifi = $state(true);
  let bold = $state(false);
  let size = $state("m");
  let terms = $state(false);
</script>

<form>
  <label
    ><input
      type="checkbox"
      checked={wifi}
      onchange={(event) => (wifi = event.currentTarget.checked)}
    />Wi-Fi</label
  >
  <label>
    <input type="checkbox" bind:checked={bold} />
    <span>Bold</span>
  </label>
  <label
    ><input
      type="radio"
      name="size"
      value="s"
      checked={size === "s"}
      onchange={() => (size = "s")}
    />Small</label
  >
  <label
    ><input
      type="radio"
      name="size"
      value="m"
      checked={size === "m"}
      onchange={() => (size = "m")}
    />Medium</label
  >
  <label
    ><input
      type="radio"
      name="size"
      value="l"
      checked={size === "l"}
      onchange={() => (size = "l")}
    />Large</label
  >
  <label
    ><input
      type="checkbox"
      required
      checked={terms}
      onchange={(event) => (terms = event.currentTarget.checked)}
    />Accept the terms</label
  >
  <p>Size: {size}</p>
</form>
