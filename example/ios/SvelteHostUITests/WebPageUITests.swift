import XCTest

final class WebPageUITests: UITestCase {
    func testLoadsHTMLInAWebPageAndSwapsIt() {
        app.terminate()
        app.launchArguments = ["-catalog", "webpage"]
        app.launch()
        let status = app.staticTexts["webpage-status"]
        waitFor(status)
        XCTAssertTrue(status.waitForLabel("Loaded “Welcome”", timeout: 60), "The page didn't report its load: \(status.label).")
        app.buttons["Notes"].tap()
        XCTAssertTrue(status.waitForLabel("Loaded “Notes”", timeout: 30), "The new page didn't report its load: \(status.label).")
    }
}
