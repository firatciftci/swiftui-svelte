<script lang="ts">
  let quantity: number | null = $state(2);
  let rating = $state(3);
  let typed = $state("");
  let price: number | null = $state(9.99);
  let status = $state("");
</script>

<form onsubmit={() => (status = "Submitted")}>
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
  <input
    testid="amount"
    type="number"
    placeholder="Price"
    format={{ style: "currency", currency: "USD" }}
    donelabel="Done"
    value={price}
    oninput={(value: number | null) => (price = value)}
    oninvalid={(message: string) => (status = message)}
  />
  <p>Price: {price ?? "empty"}</p>
  <button>Check price</button>
  {#if status !== ""}
    <p>{status}</p>
  {/if}
</form>
