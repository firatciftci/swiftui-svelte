import XCTest

final class TableUITests: UITestCase {
    func testSelectsAndSortsTheRowsOfATable() {
        app.terminate()
        app.launchArguments = ["-catalog", "tableview"]
        app.launch()
        let status = app.staticTexts["table-status"]
        waitFor(status)
        XCTAssertEqual(status.label, "Selected: nothing, first: Budget.numbers")
        app.staticTexts["Notes.txt"].firstMatch.tap()
        XCTAssertTrue(status.waitForLabel("Selected: Notes.txt, first: Budget.numbers"))
        guard UIDevice.current.userInterfaceIdiom == .pad else { return }
        XCTAssertTrue(app.staticTexts["1200 KB"].exists)
        app.buttons["Size"].firstMatch.tap()
        XCTAssertTrue(status.waitForLabel("Selected: Notes.txt, first: Notes.txt"))
        app.buttons["Size"].firstMatch.tap()
        XCTAssertTrue(status.waitForLabel("Selected: Notes.txt, first: Trip.key"))
    }
}
