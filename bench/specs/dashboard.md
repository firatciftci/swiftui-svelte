# Dashboard

The app is a single screen with a date-range control, four key figures, a chart summary, and a table of the top five products, which the user can sort. The data is fixed for each range; nothing in this app is live.

## Fixtures

The range control offers 7 days, 30 days, and 90 days; it defaults to 30 days.

Key figures by range:

| Range   | Revenue  | Orders | Conversion | Churn |
| ------- | -------- | ------ | ---------- | ----- |
| 7 days  | $12,480  | 318    | 3.2%       | 1.1%  |
| 30 days | $48,920  | 1,246  | 3.4%       | 1.4%  |
| 90 days | $139,075 | 3,702  | 3.1%       | 1.9%  |

Chart summary by range:

- 7 days: "Peak day: Tue with $2,140".
- 30 days: "Peak day: Mar 14 with $3,860".
- 90 days: "Peak day: Jan 9 with $6,420".

The table ignores the range, and its rows are the five top products by revenue, listed here as name, revenue, and orders:

1. Canvas tote, $12,640, 320
2. Ceramic mug, $9,870, 548
3. Linen notebook, $8,215, 657
4. Brass pen, $7,430, 232
5. Wool beanie, $6,990, 250

## Identifiers

- `dashboard.range.7d`, `dashboard.range.30d`, `dashboard.range.90d`: the range buttons, exactly one of which is selected.
- `dashboard.kpi.revenue.value`, `dashboard.kpi.orders.value`, `dashboard.kpi.conversion.value`, `dashboard.kpi.churn.value`: the key figures as text, where orders show a thousands separator, as in "1,246".
- `dashboard.chart.summary`: the chart summary text.
- `dashboard.sort`: the button that switches the table between sorting by revenue and sorting by orders, and its label names the sort in effect: "Sort by revenue" or "Sort by orders".
- `dashboard.row.<pos>.name`: the product name at table position `pos`, counting from 0.
- `dashboard.row.<pos>.value`: the sort figure for that row, where revenue shows as money, as in "$12,640", and orders show as a plain number, as in "657".

The chart itself is not tested.

## Acceptance tests

**DASHBOARD-1: defaults.** `dashboard.range.30d` is selected, and the key figures read "$48,920" (`dashboard.kpi.revenue.value`), "1,246" (`dashboard.kpi.orders.value`), "3.4%" (`dashboard.kpi.conversion.value`), and "1.4%" (`dashboard.kpi.churn.value`).

**DASHBOARD-2: 7 days.** After tapping `dashboard.range.7d`, `dashboard.kpi.revenue.value` reads "$12,480", `dashboard.kpi.orders.value` reads "318", and `dashboard.chart.summary` reads "Peak day: Tue with $2,140".

**DASHBOARD-3: 90 days.** Tap `dashboard.range.90d` and check that `dashboard.kpi.revenue.value` reads "$139,075" and `dashboard.kpi.conversion.value` reads "3.1%".

**DASHBOARD-4: the default table.** `dashboard.row.0.name` reads "Canvas tote", `dashboard.row.0.value` reads "$12,640", `dashboard.row.4` exists, and `dashboard.row.5` doesn't.

**DASHBOARD-5: sorting by orders.** Tap `dashboard.sort` to sort by orders, after which `dashboard.row.0.name` reads "Linen notebook", `dashboard.row.0.value` reads "657", and `dashboard.row.4.name` reads "Brass pen".

**DASHBOARD-6: sorting back.** Tap `dashboard.sort` again; `dashboard.row.0.name` reads "Canvas tote".
