import XCTest

final class ScrollPositionUITests: UITestCase {
    func testScrollsToABoundRowAndReportsTheTopRow() {
        app.terminate()
        app.launchArguments = ["-catalog", "scrollview"]
        app.launch()
        let result = app.staticTexts["scroll-top"]
        waitFor(app.staticTexts["Row 1"])
        XCTAssertEqual(result.label, "Top row: none")
        app.buttons["Show row 15"].tap()
        XCTAssertTrue(app.staticTexts["Row 15"].waitForHittable(), "Setting scrollid didn't scroll Row 15 into view.")
        XCTAssertFalse(app.staticTexts["Row 1"].isHittable, "Row 1 stayed in view after the jump.")
        XCTAssertEqual(result.label, "Top row: 15")
        app.scrollViews["rows"].swipeDown()
        XCTAssertTrue(result.waitForLabel(where: { $0 != "Top row: 15" }), "Scrolling didn't report a new top row: \(result.label).")
        let reported = Int(result.label.replacingOccurrences(of: "Top row: ", with: "")) ?? 99
        XCTAssertLessThan(reported, 15, "The top row after scrolling up was \(result.label).")
        XCTAssertTrue(app.staticTexts["Row \(reported)"].isHittable, "The reported top row isn't on screen.")
    }

    func testScrollsAListToABoundRow() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-list"]
        app.launch()
        let result = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "Top: ")).firstMatch
        waitFor(app.staticTexts["Write"])
        XCTAssertEqual(result.label, "Top: none")
        app.buttons["Show task 25"].tap()
        XCTAssertTrue(app.staticTexts["Task 25"].waitForHittable(), "Setting the list's scrollid didn't scroll Task 25 into view.")
        XCTAssertFalse(app.staticTexts["Write"].exists && app.staticTexts["Write"].isHittable, "The first row stayed in view.")
        XCTAssertEqual(result.label, "Top: Task 25")
        app.collectionViews["tasks"].swipeDown()
        XCTAssertTrue(
            result.waitForLabel(where: { $0 != "Top: Task 25" }), "Scrolling the list didn't report a new top row: \(result.label).")
        let reported = result.label.replacingOccurrences(of: "Top: ", with: "")
        XCTAssertTrue(app.staticTexts[reported].isHittable, "The reported top row \(reported) isn't on screen.")
        XCTAssertFalse(app.staticTexts["Task 25"].isHittable, "Task 25 is still on screen after scrolling up.")
    }
}
