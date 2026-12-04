import XCTest

final class CommerceAcceptanceTests: BenchTestCase {
    func testCommerce1ShowsTheProducts() {
        expectLabel("commerce.product.0.name", "Canvas tote")
        expectLabel("commerce.product.0.price", "$24.00")
        expectLabel("commerce.product.5.name", "Desk plant")
    }

    func testCommerce2CountsAddedUnits() {
        tap("commerce.product.1.add")
        tap("commerce.product.1.add")
        tap("commerce.product.0.add")
        expectLabel("commerce.cart.count", "3 items")
    }

    func testCommerce3ComputesTotals() {
        tap("commerce.product.1.add")
        tap("commerce.product.1.add")
        tap("commerce.product.0.add")
        tap("commerce.cart.open")
        expectLabel("commerce.subtotal", "$60.00")
        expectLabel("commerce.tax", "$4.80")
        expectLabel("commerce.shipping", "$0.00")
        expectLabel("commerce.total", "$64.80")
    }

    func testCommerce4ChangesQuantities() {
        tap("commerce.product.1.add")
        tap("commerce.product.1.add")
        tap("commerce.product.0.add")
        tap("commerce.cart.open")
        tap("commerce.line.1.decrement")
        expectLabel("commerce.line.1.quantity", "1")
        expectLabel("commerce.subtotal", "$42.00")
        expectLabel("commerce.tax", "$3.36")
        expectLabel("commerce.shipping", "$5.00")
        expectLabel("commerce.total", "$50.36")
        tap("commerce.line.0.decrement")
        expectAbsent("commerce.line.0.name")
        expectLabel("commerce.subtotal", "$18.00")
        expectLabel("commerce.tax", "$1.44")
        expectLabel("commerce.total", "$24.44")
    }

    func testCommerce5PlacesAnOrder() {
        tap("commerce.product.1.add")
        tap("commerce.product.1.add")
        tap("commerce.product.0.add")
        tap("commerce.cart.open")
        type("12 Harbor Road", into: "commerce.address")
        tap("commerce.place")
        expectLabel("commerce.order", "Order SN-1001")
        expectLabel("commerce.confirm.total", "Paid $64.80")
    }

    func testCommerce6DisablesPlacingAnEmptyOrder() {
        tap("commerce.cart.open")
        expectElement("commerce.empty")
        expectEnabled("commerce.place", false)
    }
}
