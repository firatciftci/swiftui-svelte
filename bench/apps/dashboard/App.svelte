<script lang="ts">
  const ranges = [
    {
      id: "7d",
      label: "7 days",
      revenue: 12480,
      orders: 318,
      conversion: "3.2%",
      churn: "1.1%",
      peak: "Tue with $2,140",
      days: [1180, 1420, 2140, 1650, 1730, 2010, 2350],
    },
    {
      id: "30d",
      label: "30 days",
      revenue: 48920,
      orders: 1246,
      conversion: "3.4%",
      churn: "1.4%",
      peak: "Mar 14 with $3,860",
      days: [1450, 1720, 1610, 2240, 3860, 2480, 1990, 2310, 2750, 2060],
    },
    {
      id: "90d",
      label: "90 days",
      revenue: 139075,
      orders: 3702,
      conversion: "3.1%",
      churn: "1.9%",
      peak: "Jan 9 with $6,420",
      days: [3120, 4210, 6420, 3890, 4470, 5120, 3740, 4980, 5530, 4260],
    },
  ];
  const products = [
    { name: "Canvas tote", revenue: 12640, orders: 320 },
    { name: "Ceramic mug", revenue: 9870, orders: 548 },
    { name: "Linen notebook", revenue: 8215, orders: 657 },
    { name: "Brass pen", revenue: 7430, orders: 232 },
    { name: "Wool beanie", revenue: 6990, orders: 250 },
  ];

  let rangeId = $state("30d");
  let sortKey: "revenue" | "orders" = $state("revenue");

  const range = $derived(
    ranges.find((item) => item.id === rangeId) ?? ranges[1] ?? ranges[0],
  );
  const peak = $derived(Math.max(...(range?.days ?? [1])));
  const rows = $derived(products.toSorted((a, b) => b[sortKey] - a[sortKey]));

  function format(value: number): string {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
</script>

<sn-stack>
  <sn-screen title="Dashboard">
    <div style="overflow-y: auto">
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 20px; width: 100%; padding: 16px"
      >
        <div
          style="display: flex; align-items: center; gap: 8px; width: fit-content"
        >
          {#each ranges as option (option.id)}
            <button
              testid="dashboard.range.{option.id}"
              aria-selected={option.id === rangeId}
              variant={option.id === rangeId ? "prominent" : "bordered"}
              onclick={() => (rangeId = option.id)}
            >
              {option.label}
            </button>
          {/each}
        </div>
        {#if range != null}
          <div
            style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; width: 100%"
          >
            <div
              style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: fit-content"
            >
              <small color="secondary">Revenue</small>
              <strong testid="dashboard.kpi.revenue.value"
                >${format(range.revenue)}</strong
              >
            </div>
            <div
              style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: fit-content"
            >
              <small color="secondary">Orders</small>
              <strong testid="dashboard.kpi.orders.value"
                >{format(range.orders)}</strong
              >
            </div>
            <div
              style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: fit-content"
            >
              <small color="secondary">Conversion</small>
              <strong testid="dashboard.kpi.conversion.value"
                >{range.conversion}</strong
              >
            </div>
            <div
              style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: fit-content"
            >
              <small color="secondary">Churn</small>
              <strong testid="dashboard.kpi.churn.value">{range.churn}</strong>
            </div>
          </div>
          <div
            style="display: flex; align-items: flex-end; gap: 4px; height: 96px; width: 100%"
          >
            {#each range.days as day, index (index)}
              <div
                style="flex: 1; height: {(day / peak) *
                  100}%; background: #3b82f6; border-radius: 3px"
              ></div>
            {/each}
          </div>
          <p testid="dashboard.chart.summary">Peak day: {range.peak}</p>
        {/if}
        <button
          testid="dashboard.sort"
          variant="bordered"
          onclick={() =>
            (sortKey = sortKey === "revenue" ? "orders" : "revenue")}
        >
          Sort by {sortKey}
        </button>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 10px; width: fit-content"
        >
          {#each rows as row, position (row.name)}
            <div
              style="display: flex; align-items: center; gap: 12px; width: fit-content"
            >
              <p testid="dashboard.row.{position}">{position + 1}</p>
              <p testid="dashboard.row.{position}.name">{row.name}</p>
              <p testid="dashboard.row.{position}.value">
                {sortKey === "revenue"
                  ? `$${format(row.revenue)}`
                  : format(row.orders)}
              </p>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </sn-screen>
</sn-stack>
