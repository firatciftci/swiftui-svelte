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
      <vstack alignment="leading" spacing={16} padding>
        {#each products as product, index (product.name)}
          <hstack spacing={12}>
            <vstack alignment="leading" spacing={2}>
              <strong testid="commerce.product.{index}.name"
                >{product.name}</strong
              >
              <p testid="commerce.product.{index}.price">
                {money(product.price)}
              </p>
            </vstack>
            <button
              testid="commerce.product.{index}.add"
              variant="bordered"
              onclick={() => change(index, 1)}
            >
              Add
            </button>
          </hstack>
        {/each}
        <hstack spacing={12}>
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
        </hstack>
      </vstack>
    </div>
  </sn-screen>
  {#if path[0] === "checkout"}
    <sn-screen title="Checkout" backbuttonhidden>
      <div style="overflow-y: auto">
        <vstack alignment="leading" spacing={12} padding>
          <button testid="commerce.back" onclick={() => (path = [])}>
            Back to shop
          </button>
          {#if lines.length === 0}
            <p testid="commerce.empty">Your cart is empty.</p>
          {/if}
          {#each lines as line (line.index)}
            <hstack spacing={12}>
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
            </hstack>
          {/each}
          <hstack spacing={8}>
            <p>Subtotal</p>
            <p testid="commerce.subtotal">{money(totals.subtotal)}</p>
          </hstack>
          <hstack spacing={8}>
            <p>Tax</p>
            <p testid="commerce.tax">{money(totals.tax)}</p>
          </hstack>
          <hstack spacing={8}>
            <p>Shipping</p>
            <p testid="commerce.shipping">{money(totals.shipping)}</p>
          </hstack>
          <hstack spacing={8}>
            <strong>Total</strong>
            <strong testid="commerce.total">{money(totals.total)}</strong>
          </hstack>
          <input
            testid="commerce.address"
            placeholder="Shipping address"
            autocomplete="street-address"
            bind:value={address}
          />
          <input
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
        </vstack>
      </div>
    </sn-screen>
  {/if}
  {#if path[1] === "confirmation"}
    <sn-screen title="Confirmation" backbuttonhidden>
      <vstack alignment="leading" spacing={8} padding>
        <h1 testid="commerce.order">Order {order.number}</h1>
        <p testid="commerce.confirm.total">Paid {money(order.total)}</p>
        <button onclick={() => (path = [])}>Keep shopping</button>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>
