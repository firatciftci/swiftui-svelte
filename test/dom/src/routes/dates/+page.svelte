<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Dates";

  let day = $state("");
  let days: Array<string> = $state([]);
  let bounded = $state("2026-03-12");
  let min: string | Date = $state("2026-03-05");
  let max = $state("2026-03-20");
  let keys = $state("2026-03-10");
  let locked = $state(false);
  let element: HTMLElement | undefined = $state();
  const changes: Array<string> = $state([]);

  $effect(() => {
    Object.assign(globalThis, { datePicker: element });
  });
</script>

<div class="flex flex-col items-start gap-3 w-fit">
  <sn-date-picker
    testid="pickup"
    bind:value={day}
    bind:this={element}
    onchange={({ detail }) => changes.push(`pickup ${detail}`)}
  >
    <p>Pickup day</p>
  </sn-date-picker>
  <p testid="pickup-day">{day}</p>
  <button testid="pickup-june" onclick={() => (day = "2026-06-01")}
    >Pickup in June</button
  >
  <button testid="pickup-march" onclick={() => (day = "2026-03-15")}
    >Pickup in March</button
  >

  <sn-date-picker
    testid="delivery"
    multiple
    value={days}
    onchange={({ detail }) => {
      days = detail;
      changes.push(`delivery ${detail.join(" ")}`);
    }}
  >
    <p>Delivery days</p>
  </sn-date-picker>
  <p testid="delivery-days">{days.join(", ")}</p>

  <sn-date-picker
    testid="bounded"
    {min}
    {max}
    bind:value={bounded}
    onchange={({ detail }) => changes.push(`bounded ${detail}`)}
  >
    <p>Bounded day</p>
  </sn-date-picker>
  <p testid="bounded-day">{bounded}</p>
  <button
    testid="move-bounds"
    onclick={() => {
      min = "2026-04-02";
      max = "2026-04-25";
    }}>Move bounds</button
  >
  <button testid="date-bound" onclick={() => (min = new Date(2026, 2, 8))}
    >Date bound</button
  >
  <button testid="instant-bound" onclick={() => (max = "2026-03-14T23:30:00Z")}
    >Instant bound</button
  >
  <button testid="outside" onclick={() => (bounded = "2026-05-30")}
    >Outside</button
  >
  <button testid="impossible" onclick={() => (bounded = "2026-02-30")}
    >Impossible</button
  >
  <button testid="garbage" onclick={() => (bounded = "x")}>Garbage</button>
  <button testid="inside" onclick={() => (bounded = "2026-03-18")}
    >Inside</button
  >

  <sn-date-picker testid="keys" bind:value={keys} disabled={locked}>
    <p>Keyboard day</p>
  </sn-date-picker>
  <p testid="keys-day">{keys}</p>
  <button testid="lock" onclick={() => (locked = !locked)}>Lock</button>

  <p testid="changes">{changes.join("; ")}</p>
</div>
