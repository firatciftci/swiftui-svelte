import XCTest

final class ChartsUITests: UITestCase {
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

    func testReportsWhatTheFingerSelectsOnAnAxisAndOnAPie() {
        app.terminate()
        app.launchArguments = ["-catalog", "charts"]
        app.launch()
        let steps = app.otherElements["steps-chart"]
        waitFor(steps)
        let thursday = steps.otherElements.matching(NSPredicate(format: "label BEGINSWITH 'Nov 26,'")).firstMatch
        waitFor(thursday)
        thursday.press(forDuration: 1)
        let day = app.staticTexts["steps-day"]
        XCTAssertTrue(day.waitForLabel("Nov 26: 9,900 steps"), "The day didn't change: \(day.label).")
        app.swipeUp()
        let pie = app.otherElements["spending-chart"]
        waitFor(pie)
        let sectors = pie.otherElements.matching(NSPredicate(format: "label IN %@", ["Rent", "Food", "Travel", "Fun"]))
        XCTAssertEqual(sectors.count, 4)
        var bounds = CGRect.null
        for sector in sectors.allElementsBoundByIndex { bounds = bounds.union(sector.frame) }
        let slice = app.staticTexts["spending-slice"]
        for (dx, expected) in [(0.4, "Rent: $1,200 a month"), (-0.4, "Food: $450 a month")] {
            let offset = CGVector(dx: bounds.midX - pie.frame.minX + dx * bounds.width, dy: bounds.midY - pie.frame.minY)
            pie.coordinate(withNormalizedOffset: .zero).withOffset(offset).press(forDuration: 1)
            XCTAssertTrue(slice.waitForLabel(expected), "The slice didn't change: \(slice.label).")
        }
    }
}
