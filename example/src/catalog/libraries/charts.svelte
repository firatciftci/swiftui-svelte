<script lang="ts">
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  let north = $state([32, 45, 38, 61, 54, 72]);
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
</script>

<scrollview>
  <vstack spacing={24} padding alignment="leading">
    <txt font="headline">Sales by region</txt>
    <chart
      testid="sales-chart"
      height={220}
      legend="bottom"
      ylabel="Sales"
      colors={{ North: "blue", South: "orange" }}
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
    </chart>
    <btn
      testid="double-june"
      onclick={() => (north = north.with(5, (north[5] ?? 0) * 2))}
      >Double June in the north</btn
    >
    <txt font="headline">Steps this week</txt>
    <chart testid="steps-chart" height={180} ydomain={[0, 25_000]}>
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
    </chart>
    <txt font="headline">Price by weight</txt>
    <chart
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
  </vstack>
</scrollview>
