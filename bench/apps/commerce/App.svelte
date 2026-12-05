<script lang="ts">
  const products = [
    { name: "Canvas tote", price: 2400 },
    { name: "Ceramic mug", price: 1800 },
    { name: "Linen notebook", price: 1250 },
    { name: "Brass pen", price: 3200 },
    { name: "Wool beanie", price: 2800 },
    { name: "Desk plant", price: 1600 },
  ];

  let quantities: Array<number> = $state(products.map(() => 0));
  let address = $state("");
  let card = $state("4242 4242 4242 4242");
  let orderCount = $state(0);
  let order = $state({ number: "", total: 0 });
  let path: Array<string | number> = $state([]);

  const lines = $derived(
    products.flatMap((product, index) => {
      const quantity = quantities[index] ?? 0;
      return quantity > 0 ? [{ index, product, quantity }] : [];
    }),
  );
  const totals = $derived.by(() => {
    let units = 0;
    let subtotal = 0;
    for (const line of lines) {
      units += line.quantity;
      subtotal += line.product.price * line.quantity;
    }
    const tax = Math.floor((subtotal * 8 + 50) / 100);
    const shipping = subtotal > 0 && subtotal < 5000 ? 500 : 0;
    return { units, subtotal, tax, shipping, total: subtotal + tax + shipping };
  });
  const canPlace = $derived(lines.length > 0 && address.trim() !== "");

  function money(cents: number): string {
    const dollars = String(Math.floor(cents / 100)).replace(
      /\B(?=(\d{3})+(?!\d))/g,
      ",",
    );
    return `$${dollars}.${String(cents % 100).padStart(2, "0")}`;
  }

  function change(index: number, step: number): void {
    quantities[index] = Math.max(0, (quantities[index] ?? 0) + step);
  }

  function place(): void {
    order = { number: `SN-${1001 + orderCount}`, total: totals.total };
    orderCount += 1;
    quantities = products.map(() => 0);
    path = ["checkout", "confirmation"];
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Shop">
    <div style="overflow-y: auto">
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 16px; width: fit-content; padding: 16px"
      >
        {#each products as product, index (product.name)}
          <div
            style="display: flex; align-items: center; gap: 12px; width: fit-content"
          >
            <div
              style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: fit-content"
            >
              <strong testid="commerce.product.{index}.name"
                >{product.name}</strong
              >
              <p testid="commerce.product.{index}.price">
                {money(product.price)}
              </p>
            </div>
            <button
              testid="commerce.product.{index}.add"
              variant="bordered"
              onclick={() => change(index, 1)}
            >
              Add
            </button>
          </div>
        {/each}
        <div
          style="display: flex; align-items: center; gap: 12px; width: fit-content"
        >
          <p testid="commerce.cart.count">
            {totals.units === 1 ? "1 item" : `${totals.units} items`}
          </p>
          <button
            testid="commerce.cart.open"
            variant="prominent"
            onclick={() => (path = ["checkout"])}
          >
            Checkout
          </button>
        </div>
      </div>
    </div>
  </sn-screen>
  {#if path[0] === "checkout"}
    <sn-screen title="Checkout" backbuttonhidden>
      <div style="overflow-y: auto">
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 12px; width: 100%; padding: 16px"
        >
          <button testid="commerce.back" onclick={() => (path = [])}>
            Back to shop
          </button>
          {#if lines.length === 0}
            <p testid="commerce.empty">Your cart is empty.</p>
          {/if}
          {#each lines as line (line.index)}
            <div
              style="display: flex; align-items: center; gap: 12px; width: fit-content"
            >
              <p testid="commerce.line.{line.index}.name">
                {line.product.name}
              </p>
              <button
                testid="commerce.line.{line.index}.decrement"
                variant="bordered"
                onclick={() => change(line.index, -1)}
              >
                Less
              </button>
              <p testid="commerce.line.{line.index}.quantity">
                {line.quantity}
              </p>
              <button
                testid="commerce.line.{line.index}.increment"
                variant="bordered"
                onclick={() => change(line.index, 1)}
              >
                More
              </button>
            </div>
          {/each}
          <div
            style="display: flex; align-items: center; gap: 8px; width: fit-content"
          >
            <p>Subtotal</p>
            <p testid="commerce.subtotal">{money(totals.subtotal)}</p>
          </div>
          <div
            style="display: flex; align-items: center; gap: 8px; width: fit-content"
          >
            <p>Tax</p>
            <p testid="commerce.tax">{money(totals.tax)}</p>
          </div>
          <div
            style="display: flex; align-items: center; gap: 8px; width: fit-content"
          >
            <p>Shipping</p>
            <p testid="commerce.shipping">{money(totals.shipping)}</p>
          </div>
          <div
            style="display: flex; align-items: center; gap: 8px; width: fit-content"
          >
            <strong>Total</strong>
            <strong testid="commerce.total">{money(totals.total)}</strong>
          </div>
          <input
            style="align-self: stretch"
            testid="commerce.address"
            placeholder="Shipping address"
            autocomplete="street-address"
            bind:value={address}
          />
          <input
            style="align-self: stretch"
            testid="commerce.card"
            placeholder="Card number"
            inputmode="numeric"
            bind:value={card}
          />
          <button
            testid="commerce.place"
            variant="prominent"
            disabled={!canPlace}
            onclick={place}
          >
            Place order
          </button>
        </div>
      </div>
    </sn-screen>
  {/if}
  {#if path[1] === "confirmation"}
    <sn-screen title="Confirmation" backbuttonhidden>
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content; padding: 16px"
      >
        <h1 testid="commerce.order">Order {order.number}</h1>
        <p testid="commerce.confirm.total">Paid {money(order.total)}</p>
        <button onclick={() => (path = [])}>Keep shopping</button>
      </div>
    </sn-screen>
  {/if}
</sn-stack>
