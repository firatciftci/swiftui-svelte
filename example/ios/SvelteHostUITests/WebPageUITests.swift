import XCTest

extension SvelteHostUITests {
    func testLoadsHTMLInAWebPageAndSwapsIt() {
        app.terminate()
        app.launchArguments = ["-catalog", "webpage"]
        app.launch()
        let status = app.staticTexts["webpage-status"]
        waitFor(app.webViews.staticTexts["Hello from HTML"])
        XCTAssertTrue(status.waitForLabel("Loaded “Welcome”"), "The page didn't report its load: \(status.label).")
        app.buttons["Notes"].tap()
        waitFor(app.webViews.staticTexts["Release notes"])
        XCTAssertTrue(status.waitForLabel("Loaded “Notes”"), "The new page didn't report its load: \(status.label).")
        XCTAssertFalse(app.webViews.staticTexts["Hello from HTML"].exists)
    }
}
