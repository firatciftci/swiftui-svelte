<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Switches";

  let wifi = $state(true);
  let bold = $state(false);
  let size = $state("m");
  let terms = $state(false);
  let drawn = $state(true);
  let toppings: Array<string> = $state(["cheese"]);
  const events: Array<string> = $state([]);
</script>

<form>
  <label
    ><input
      type="checkbox"
      switch
      checked={wifi}
      onchange={(event) => {
        wifi = event.currentTarget.checked;
        events.push(`${event.type} ${String(event.currentTarget.checked)}`);
      }}
    />Wi-Fi</label
  >
  <label>
    <input type="checkbox" switch={drawn} bind:checked={bold} />
    <span>Bold</span>
  </label>
  <label
    ><input
      type="checkbox"
      checked={terms}
      onchange={(event) => (terms = event.currentTarget.checked)}
    />Accept the terms</label
  >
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
      switch
      bind:group={toppings}
      value="cheese"
    />Cheese</label
  >
  <label
    ><input
      type="checkbox"
      switch
      bind:group={toppings}
      value="olives"
    />Olives</label
  >
  <p testid="state">
    Wi-Fi {wifi}, bold {bold}, terms {terms}, size {size}, toppings {toppings.join(
      " ",
    )}
  </p>
  <p testid="events">{events.join(", ")}</p>
  <button type="button" onclick={() => (drawn = !drawn)}>Toggle style</button>
  <button type="button" onclick={() => (bold = !bold)}>Toggle bold</button>
</form>
