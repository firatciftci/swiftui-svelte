<script lang="ts">
  let quantity: number | null = $state(2);
  let rating = $state(3);
  let typed = $state("");
</script>

<form>
  <input
    type="number"
    min={0}
    max={10}
    step={1}
    value={quantity}
    oninput={(value: number | null) => (quantity = value)}
  />
  <input
    type="number"
    step="any"
    placeholder="Any decimal"
    oninput={(value: number | null) =>
      (typed = value === null ? "" : String(value))}
  />
  <p>Decimal: {typed === "" ? "empty" : typed}</p>
  <p>Quantity: {quantity ?? "empty"}</p>
  <input type="range" min={0} max={5} step={1} bind:value={rating} />
  <p>Rating: {rating}</p>
</form>
