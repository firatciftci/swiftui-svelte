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
    aria-label="Quantity"
    min={0}
    max={10}
    step={1}
    value={quantity}
    oninput={(event) =>
      (quantity =
        event.currentTarget.value === ""
          ? null
          : event.currentTarget.valueAsNumber)}
  />
  <input
    type="number"
    testid="decimal-field"
    step="any"
    placeholder="Any decimal"
    oninput={(event) => (typed = event.currentTarget.value)}
  />
  <p>Decimal: {typed === "" ? "empty" : typed}</p>
  <p>Quantity: {quantity ?? "empty"}</p>
  <input
    type="range"
    aria-label="Rating"
    min={0}
    max={5}
    step={1}
    bind:value={rating}
  />
  <p>Rating: {rating}</p>
  <input
    testid="amount"
    type="number"
    placeholder="Price"
    format={{ style: "currency", currency: "USD" }}
    donelabel="Done"
    value={price}
    oninput={(event) =>
      (price =
        event.currentTarget.value === ""
          ? null
          : event.currentTarget.valueAsNumber)}
    oninvalid={(event) => (status = event.currentTarget.validationMessage)}
  />
  <p>Price: {price ?? "empty"}</p>
  <button>Check price</button>
  {#if status !== ""}
    <p>{status}</p>
  {/if}
</form>
