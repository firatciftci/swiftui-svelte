<script lang="ts">
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  let north = $state([32, 45, 38, 61, 54, 72]);
  let touchedMonth = $state<string | null>(null);
  const monthIndex = $derived(
    touchedMonth == null ? -1 : months.indexOf(touchedMonth),
  );
  const south = [20, 28, 35, 30, 42, 39];
  const average = $derived.by(() => {
    let total = 0;
    for (const value of [...north, ...south]) total += value;
    return Math.round(total / months.length);
  });
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(2026, 10, 23 + index);
    return {
      date,
      steps: [6200, 8100, 7400, 9900, 5600, 11_200, 8700][index] ?? 0,
    };
  });
  const points = [
    { weight: 2.1, price: 14, size: 8 },
    { weight: 3.4, price: 22, size: 12 },
    { weight: 1.2, price: 9, size: 6 },
    { weight: 4.8, price: 31, size: 16 },
    { weight: 2.9, price: 18, size: 10 },
  ];
  const spending = [
    { name: "Rent", amount: 1200 },
    { name: "Food", amount: 450 },
    { name: "Travel", amount: 180 },
    { name: "Fun", amount: 220 },
  ];
  let slice = $state<string | null>(null);
  const picked = $derived(spending.find((item) => item.name === slice));
  let pickedDay = $state<(typeof days)[number] | null>(null);

  function pickDay(value: string | number | null) {
    if (typeof value !== "string") return;
    const time = new Date(value).getTime();
    const distance = (candidate: (typeof days)[number]) =>
      Math.abs(candidate.date.getTime() - time);
    let nearest: (typeof days)[number] | null = null;
    for (const candidate of days) {
      if (nearest == null || distance(candidate) < distance(nearest))
        nearest = candidate;
    }
    pickedDay = nearest;
  }
</script>

<div class="overflow-y-auto">
  <div class="flex flex-col items-start gap-6 w-full p-4">
    <p font="headline">Sales by region</p>
    <chart
      class="self-stretch"
      testid="sales-chart"
      height={220}
      legend="bottom"
      ylabel="Sales"
      colors={{ North: "blue", South: "orange" }}
      bind:xselection={touchedMonth}
    >
      {#each months as month, index (month)}
        <barmark x={month} y={north[index] ?? 0} series="North" />
        <barmark x={month} y={south[index] ?? 0} series="South" />
      {/each}
      <rulemark
        y={average}
        color="red"
        linewidth={2}
        label="Average {average}"
      />
      {#if touchedMonth != null}
        <rulemark
          x={touchedMonth}
          color="gray"
          linewidth={1}
          label="North {north[monthIndex]}, South {south[monthIndex]}"
        />
      {/if}
    </chart>
    <button
      testid="double-june"
      onclick={() => (north = north.with(5, (north[5] ?? 0) * 2))}
      >Double June in the north</button
    >
    <p font="headline">Steps this week</p>
    <chart
      class="self-stretch"
      testid="steps-chart"
      height={180}
      ydomain={[0, 25_000]}
      onxselectionchange={({ detail }) => pickDay(detail)}
    >
      {#each days as day (day.date.getTime())}
        <linemark
          x={day.date}
          y={day.steps}
          interpolation="catmullRom"
          symbol="circle"
          color="green"
        />
        <areamark
          x={day.date}
          y={day.steps}
          interpolation="catmullRom"
          color="green"
          opacity={0.15}
        />
      {/each}
      {#if pickedDay != null}
        <rulemark x={pickedDay.date} color="green" opacity={0.5} />
      {/if}
    </chart>
    <p testid="steps-day" font="caption" color="secondary">
      {pickedDay == null
        ? "Touch and hold the chart to pick a day."
        : `${pickedDay.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}: ${pickedDay.steps.toLocaleString("en-US")} steps`}
    </p>
    <p font="headline">Price by weight</p>
    <chart
      class="self-stretch"
      testid="price-chart"
      height={180}
      xlabel="Weight (kg)"
      ylabel="Price ($)"
    >
      {#each points as point (point.weight)}
        <pointmark
          x={point.weight}
          y={point.price}
          size={point.size}
          symbol="diamond"
          color="purple"
        />
      {/each}
    </chart>
    <p font="headline">Spending</p>
    <chart
      class="self-stretch"
      testid="spending-chart"
      height={220}
      sectorselection={slice}
      onsectorselectionchange={({ detail: name }) => {
        if (name != null) slice = name;
      }}
    >
      {#each spending as item (item.name)}
        <sectormark
          angle={item.amount}
          series={item.name}
          innerradius={0.6}
          angularinset={1.5}
          radius={4}
          opacity={slice == null || slice === item.name ? 1 : 0.4}
        />
      {/each}
    </chart>
    <p testid="spending-slice" font="caption" color="secondary">
      {picked == null
        ? "Touch and hold a slice to see what it costs."
        : `${picked.name}: $${picked.amount.toLocaleString("en-US")} a month`}
    </p>
  </div>
</div>
