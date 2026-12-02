import XCTest

final class DashboardAcceptanceTests: BenchTestCase {
    func testDashboard1ShowsTheDefaultRange() {
        expectSelected("dashboard.range.30d")
        expectLabel("dashboard.kpi.revenue.value", "$48,920")
        expectLabel("dashboard.kpi.orders.value", "1,246")
        expectLabel("dashboard.kpi.conversion.value", "3.4%")
        expectLabel("dashboard.kpi.churn.value", "1.4%")
    }

    func testDashboard2ShowsSevenDays() {
        tap("dashboard.range.7d")
        expectLabel("dashboard.kpi.revenue.value", "$12,480")
        expectLabel("dashboard.kpi.orders.value", "318")
        expectLabel("dashboard.chart.summary", "Peak day: Tue with $2,140")
    }

    func testDashboard3ShowsNinetyDays() {
        tap("dashboard.range.90d")
        expectLabel("dashboard.kpi.revenue.value", "$139,075")
        expectLabel("dashboard.kpi.conversion.value", "3.1%")
    }

    func testDashboard4ShowsTheTopFiveProducts() {
        expectLabel("dashboard.row.0.name", "Canvas tote")
        expectLabel("dashboard.row.0.value", "$12,640")
        expectElement("dashboard.row.4")
        expectAbsent("dashboard.row.5")
    }

    func testDashboard5SortsByOrders() {
        tap("dashboard.sort")
        expectLabel("dashboard.row.0.name", "Linen notebook")
        expectLabel("dashboard.row.0.value", "657")
        expectLabel("dashboard.row.4.name", "Brass pen")
    }

    func testDashboard6SortsBackByRevenue() {
        tap("dashboard.sort")
        tap("dashboard.sort")
        expectLabel("dashboard.row.0.name", "Canvas tote")
    }
}
