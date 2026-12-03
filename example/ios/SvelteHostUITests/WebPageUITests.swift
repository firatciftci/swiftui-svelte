import XCTest

final class WebPageUITests: UITestCase {
    func testLoadsSrcdocInAnIframeAndSwapsIt() {
        app.terminate()
        app.launchArguments = ["-catalog", "iframe"]
        app.launch()
        let status = app.staticTexts["iframe-status"]
        waitFor(status)
        XCTAssertTrue(status.waitForLabel("Loaded “Welcome”", timeout: 60), "The page didn't report its load: \(status.label).")
        app.buttons["Notes"].tap()
        XCTAssertTrue(status.waitForLabel("Loaded “Notes”", timeout: 30), "The new page didn't report its load: \(status.label).")
    }
}
