<script lang="ts">
  const ranges = [
    {
      id: "7d",
      label: "7 days",
      revenue: "$12,480",
      orders: "318",
      conversion: "3.2%",
      churn: "1.1%",
      summary: "Peak day: Tue with $2,140",
    },
    {
      id: "30d",
      label: "30 days",
      revenue: "$48,920",
      orders: "1,246",
      conversion: "3.4%",
      churn: "1.4%",
      summary: "Peak day: Mar 14 with $3,860",
    },
    {
      id: "90d",
      label: "90 days",
      revenue: "$139,075",
      orders: "3,702",
      conversion: "3.1%",
      churn: "1.9%",
      summary: "Peak day: Jan 9 with $6,420",
    },
  ];
  const products = [
    { name: "Canvas tote", revenue: 12_640, orders: 320 },
    { name: "Ceramic mug", revenue: 9870, orders: 548 },
    { name: "Linen notebook", revenue: 8215, orders: 657 },
    { name: "Brass pen", revenue: 7430, orders: 232 },
    { name: "Wool beanie", revenue: 6990, orders: 250 },
  ];
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

  let selected = $state("30d");
  let isByOrders = $state(false);

  const range = $derived(ranges.find((item) => item.id === selected));
  const rows = $derived(
    products.toSorted((a, b) =>
      isByOrders ? b.orders - a.orders : b.revenue - a.revenue,
    ),
  );
  const figures = $derived([
    ["revenue", "Revenue", range?.revenue],
    ["orders", "Orders", range?.orders],
    ["conversion", "Conversion", range?.conversion],
    ["churn", "Churn", range?.churn],
  ]);
</script>

<scrollview>
  <vstack alignment="leading" spacing={16} padding>
    <hstack spacing={8}>
      {#each ranges as item (item.id)}
        <button
          testid="dashboard.range.{item.id}"
          a11ytraits={item.id === selected ? "selected" : []}
          variant={item.id === selected ? "prominent" : "bordered"}
          onclick={() => (selected = item.id)}
        >
          {item.label}
        </button>
      {/each}
    </hstack>
    <hstack spacing={16}>
      {#each figures as [id, label, value] (id)}
        <vstack alignment="leading">
          <small>{label}</small>
          <strong testid="dashboard.kpi.{id}.value">{value}</strong>
        </vstack>
      {/each}
    </hstack>
    <p testid="dashboard.chart.summary">{range?.summary}</p>
    <button testid="dashboard.sort" onclick={() => (isByOrders = !isByOrders)}>
      {isByOrders ? "Sort by orders" : "Sort by revenue"}
    </button>
    {#each rows as row, position (row.name)}
      <hstack testid="dashboard.row.{position}" a11ychildren="contain">
        <p testid="dashboard.row.{position}.name">{row.name}</p>
        <spacer />
        <p testid="dashboard.row.{position}.value">
          {isByOrders ? row.orders : money.format(row.revenue)}
        </p>
      </hstack>
    {/each}
  </vstack>
</scrollview>
