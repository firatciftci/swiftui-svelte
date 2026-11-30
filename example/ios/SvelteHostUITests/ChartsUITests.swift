import XCTest

extension SvelteHostUITests {
    func testDrawsMarksFromEachBlocksAndUpdatesThem() {
        app.terminate()
        app.launchArguments = ["-catalog", "charts"]
        app.launch()
        let sales = app.otherElements["sales-chart"]
        waitFor(sales)
        let june = sales.otherElements["Jun"]
        waitFor(june)
        XCTAssertEqual(june.value as? String, "total 111, 2 Series")
        XCTAssertEqual(
            sales.otherElements.matching(NSPredicate(format: "label IN %@", ["Jan", "Feb", "Mar", "Apr", "May", "Jun"])).count, 6)
        app.buttons["double-june"].tap()
        XCTAssertTrue(june.waitForValue("total 183, 2 Series"), "The bar didn't grow: \(june.value ?? "nil").")
        XCTAssertEqual(app.otherElements["steps-chart"].otherElements.matching(NSPredicate(format: "label BEGINSWITH 'Nov '")).count, 7)
        XCTAssertEqual(app.otherElements["price-chart"].otherElements.matching(NSPredicate(format: "label CONTAINS ' to '")).count, 5)
    }
}
