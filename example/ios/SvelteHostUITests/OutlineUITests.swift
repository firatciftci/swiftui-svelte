import XCTest

final class OutlineUITests: UITestCase {
    func testExpandsAnOutlineAndSelectsANestedRow() {
        app.terminate()
        app.launchArguments = ["-catalog", "disclosuregroup"]
        app.launch()
        let status = app.staticTexts["outline-status"]
        waitFor(status)
        XCTAssertEqual(status.label, "Selected: nothing, recents shown")
        XCTAssertFalse(app.staticTexts["Taxes"].exists)
        app.buttons["Documents"].firstMatch.tap()
        waitFor(app.staticTexts["Taxes"])
        app.buttons["Taxes"].firstMatch.tap()
        waitFor(app.staticTexts["2026.pdf"])
        app.staticTexts["2026.pdf"].tap()
        XCTAssertTrue(status.waitForLabel("Selected: 2026.pdf, recents shown"))

        let recent = app.staticTexts["Notes.txt"]
        XCTAssertTrue(recent.exists)
        app.buttons["Recents"].firstMatch.tap()
        XCTAssertTrue(recent.disappears())
        XCTAssertTrue(status.waitForLabel("Selected: 2026.pdf, recents hidden"))
    }
}
