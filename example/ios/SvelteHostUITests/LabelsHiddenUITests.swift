import XCTest

final class LabelsHiddenUITests: UITestCase {
    func testHidesAControlsLabelAndKeepsItsSiblingText() {
        launch(["-resetStorage", "-catalog", "environment"])
        let toggle = app.switches["Wi-Fi"]
        waitFor(toggle)
        if !toggle.isHittable { app.swipeUp() }
        settle(toggle)
        XCTAssertLessThan(toggle.frame.width, 80)
        let label = app.staticTexts["Wi-Fi"]
        XCTAssertTrue(label.exists)
        XCTAssertLessThan(label.frame.maxX, toggle.frame.minX)
    }
}
