<script lang="ts">
  const products = [
    { name: "Canvas tote", cents: 2400 },
    { name: "Ceramic mug", cents: 1800 },
    { name: "Linen notebook", cents: 1250 },
    { name: "Brass pen", cents: 3200 },
    { name: "Wool beanie", cents: 2800 },
    { name: "Desk plant", cents: 1600 },
  ];
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });

  const quantities = $state(products.map(() => 0));
  let address = $state("");
  let card = $state("4242 4242 4242 4242");
  let orders = $state(0);
  let paid = $state(0);
  let path: Array<string | number> = $state([]);

  const count = $derived.by(() => {
    let sum = 0;
    for (const quantity of quantities) sum += quantity;
    return sum;
  });
  const subtotal = $derived.by(() => {
    let sum = 0;
    for (const [index, product] of products.entries())
      sum += product.cents * (quantities[index] ?? 0);
    return sum;
  });

  function change(index: number, by: number): void {
    quantities[index] = (quantities[index] ?? 0) + by;
  }
  const tax = $derived(Math.floor((subtotal * 8 + 50) / 100));
  const shipping = $derived(subtotal < 5000 ? 500 : 0);
  const total = $derived(subtotal + tax + shipping);

  function format(cents: number): string {
    return money.format(cents / 100);
  }

  function place(): void {
    paid = total;
    orders++;
    quantities.fill(0);
    address = "";
    path = ["confirmation"];
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Products">
    <vstack spacing={0}>
      <sn-list>
        {#each products as product, index (product.name)}
          <hstack spacing={12}>
            <vstack alignment="leading">
              <p testid="commerce.product.{index}.name">{product.name}</p>
              <p testid="commerce.product.{index}.price">
                {format(product.cents)}
              </p>
            </vstack>
            <spacer />
            <button
              testid="commerce.product.{index}.add"
              onclick={() => change(index, 1)}
            >
              Add
            </button>
          </hstack>
        {/each}
      </sn-list>
      <hstack spacing={12} padding>
        <p testid="commerce.cart.count">
          {count}
          {count === 1 ? "item" : "items"}
        </p>
        <spacer />
        <button
          testid="commerce.cart.open"
          onclick={() => (path = ["checkout"])}
        >
          Checkout
        </button>
      </hstack>
    </vstack>
  </sn-screen>
  {#if path[0] === "checkout"}
    <sn-screen title="Checkout" backbuttonhidden>
      <form>
        <button testid="commerce.back" onclick={() => (path = [])}>Back</button>
        {#if count === 0}
          <p testid="commerce.empty">Your cart is empty.</p>
        {/if}
        {#each products as product, index (product.name)}
          {#if (quantities[index] ?? 0) > 0}
            <hstack spacing={12}>
              <p testid="commerce.line.{index}.name">{product.name}</p>
              <spacer />
              <button
                testid="commerce.line.{index}.decrement"
                onclick={() => change(index, -1)}
              >
                −
              </button>
              <p testid="commerce.line.{index}.quantity">{quantities[index]}</p>
              <button
                testid="commerce.line.{index}.increment"
                onclick={() => change(index, 1)}
              >
                +
              </button>
            </hstack>
          {/if}
        {/each}
        <hstack>
          <p>Subtotal</p>
          <spacer />
          <p testid="commerce.subtotal">{format(subtotal)}</p>
        </hstack>
        <hstack>
          <p>Tax</p>
          <spacer />
          <p testid="commerce.tax">{format(tax)}</p>
        </hstack>
        <hstack>
          <p>Shipping</p>
          <spacer />
          <p testid="commerce.shipping">{format(shipping)}</p>
        </hstack>
        <hstack>
          <p>Total</p>
          <spacer />
          <p testid="commerce.total">{format(total)}</p>
        </hstack>
        <input
          testid="commerce.address"
          placeholder="Address"
          bind:value={address}
        />
        <input testid="commerce.card" inputmode="numeric" bind:value={card} />
        <button
          testid="commerce.place"
          disabled={count === 0 || address.trim() === ""}
          onclick={place}
        >
          Place order
        </button>
      </form>
    </sn-screen>
  {:else if path[0] === "confirmation"}
    <sn-screen title="Confirmation">
      <vstack spacing={8} padding>
        <h1 testid="commerce.order">Order SN-{1000 + orders}</h1>
        <p testid="commerce.confirm.total">Paid {format(paid)}</p>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>
