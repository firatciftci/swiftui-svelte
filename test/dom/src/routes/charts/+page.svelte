<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Charts";

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  let sales = $state([
    { month: "Jan", north: 30, south: 20 },
    { month: "Feb", north: 45, south: 25 },
    { month: "Mar", north: 60, south: 15 },
  ]);
  let ydomain = $state<[number, number] | undefined>();
  let width = $state(600);
  let picked = $state<string | number | null>(null);
  let slice = $state<string | null>(null);
  const markup = '<img src="x" onerror="globalThis.chartAttack = true">';
  const hostileColor = "rgb(0 0 0); background: url(javascript:alert(1))";
</script>

<div class="flex flex-col items-start gap-4 p-4">
  <div style:width="{width}px">
    <chart
      testid="bars"
      height={240}
      ylabel="Sales"
      legend="bottom"
      colors={{ North: "teal", South: "#ff00ff" }}
      {ydomain}
      bind:xselection={picked}
    >
      {#each sales as row (row.month)}
        <barmark x={row.month} y={row.north} series="North" />
        <barmark x={row.month} y={row.south} series="South" />
      {/each}
      <rulemark y={50} color="red" linewidth={2} label="Target" />
    </chart>
  </div>
  <p data-testid="picked">{picked ?? "none"}</p>
  <div class="flex items-center gap-2 w-fit">
    <button
      data-testid="append"
      onclick={() => {
        const month = months[sales.length] ?? `M${String(sales.length)}`;
        sales = [...sales, { month, north: 100, south: 50 }];
      }}>Append</button
    >
    <button data-testid="remove" onclick={() => (sales = sales.slice(0, -1))}
      >Remove</button
    >
    <button
      data-testid="replace"
      onclick={() =>
        (sales = [
          { month: "Q1", north: 10, south: 5 },
          { month: "Q2", north: 12, south: 8 },
        ])}>Replace</button
    >
    <button data-testid="reverse" onclick={() => (sales = sales.toReversed())}
      >Reverse</button
    >
    <button data-testid="domain" onclick={() => (ydomain = [0, 400])}
      >Domain</button
    >
    <button data-testid="narrow" onclick={() => (width = 300)}>Narrow</button>
  </div>
  <chart testid="lines" height={200} legend="top" xlabel="Day">
    {#each [1, 2, 3, 4] as day (day)}
      <linemark
        x={day}
        y={day * day}
        series="Squares"
        symbol="square"
        interpolation="monotone"
      />
      <linemark
        x={day}
        y={day * 2}
        series="Doubles"
        interpolation="stepEnd"
        linewidth={4}
      />
    {/each}
  </chart>
  <chart testid="points" height={180}>
    <pointmark x={1.5} y={3} symbol="triangle" size={12} color="purple" />
    <pointmark x={4} y={9} symbol="cross" color="orange" label="Peak" />
  </chart>
  <chart testid="areas" height={180}>
    {#each ["2026-03-01", "2026-03-02", "2026-03-03"] as day, index (day)}
      <areamark x={day} y={index + 1} series="Calls" />
      <areamark x={day} y={2} series="Mail" />
    {/each}
  </chart>
  <chart testid="horizontal" height={160}>
    <barmark x={8} y="Tea" radius={4} />
    <barmark x={5} y="Coffee" />
  </chart>
  <chart
    testid="pie"
    height={220}
    onsectorselectionchange={({ detail }) => (slice = detail)}
  >
    <sectormark angle={3} series="Rent" label="Rent" innerradius={0.5} />
    <sectormark angle={1} series="Food" angularinset={2} radius={4} />
  </chart>
  <p data-testid="slice">{slice ?? "none"}</p>
  <chart testid="hostile" height={200} colors={{ [markup]: hostileColor }}>
    <barmark x="A" y={Number.NaN} />
    <barmark x="B" y={Number.POSITIVE_INFINITY} />
    <barmark x="C" y={1e308} series={markup} label={markup} />
    <barmark x="C" y={1e308} series={markup} />
    <barmark x={markup} y={2} color={hostileColor} opacity={Number.NaN} />
    <rulemark y={-1e308} label={markup} linewidth={Number.POSITIVE_INFINITY} />
  </chart>
  <chart testid="empty" height={120}></chart>
</div>
