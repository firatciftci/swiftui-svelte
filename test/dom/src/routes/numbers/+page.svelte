<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  type Format = {
    style?: "decimal" | "percent" | "currency";
    currency?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  };

  const screen = useScreen();
  screen.title = "Numbers";

  let quantity: number | null = $state(2);
  let price: number | null = $state(9.99);
  let share: number | null = $state(0.25);
  let amount: number | null = $state(1234.5);
  let plain: number | null = $state(null);
  let status = $state("");
  let format: Format = $state({ style: "currency", currency: "USD" });
  let submitted = $state("");
  const events: Array<string> = $state([]);
  const hostile: unknown = "currency";
  const hostileCurrency: unknown = { style: "currency", currency: "<b>" };
</script>

<form
  onsubmit={(event) => {
    submitted = JSON.stringify(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    status = "Submitted";
  }}
>
  <input
    type="number"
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
  <p testid="quantity">Quantity: {quantity ?? "empty"}</p>
  <label
    >Price <input
      testid="amount"
      name="price"
      type="number"
      placeholder="Price"
      {format}
      value={price}
      oninput={(event) => {
        events.push(
          `${event.type} ${event.currentTarget.value} ${String(event.currentTarget.valueAsNumber)}`,
        );
        price =
          event.currentTarget.value === ""
            ? null
            : event.currentTarget.valueAsNumber;
      }}
      onchange={(event) =>
        events.push(`${event.type} ${event.currentTarget.value}`)}
      onfocus={() => events.push("focus")}
      onblur={() => events.push("blur")}
      oninvalid={(event) =>
        (status = `${event.currentTarget.validationMessage} ${String(event.currentTarget.validity.badInput)}`)}
    /></label
  >
  <p testid="price">Price: {price ?? "empty"}</p>
  <label
    >Share <input
      name="share"
      type="number"
      format={{ style: "percent" }}
      bind:value={share}
    /></label
  >
  <p testid="share">Share: {share ?? "empty"}</p>
  <label
    >Amount <input
      name="amount"
      type="number"
      format={{ maximumFractionDigits: 2 }}
      min={0}
      bind:value={amount}
    /></label
  >
  <p testid="amount-value">Amount: {amount ?? "empty"}</p>
  <label
    >Plain <input
      name="plain"
      type="number"
      format={hostile as Format}
      bind:value={plain}
    /></label
  >
  <label
    >Odd currency <input
      name="odd"
      type="number"
      format={hostileCurrency as Format}
      value={3}
    /></label
  >
  <p testid="events">{events.join(", ")}</p>
  <button>Check price</button>
  <button type="button" onclick={() => (format = { style: "percent" })}
    >Use percent</button
  >
  <button type="button" onclick={() => (price = 42)}>Set 42</button>
  <p testid="status">{status}</p>
  <p testid="submitted">{submitted}</p>
</form>
