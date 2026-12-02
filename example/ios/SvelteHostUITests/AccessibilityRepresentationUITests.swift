import XCTest

final class AccessibilityRepresentationUITests: UITestCase {
    func testExposesACustomControlThroughItsAccessibilityRepresentation() {
        app.terminate()
        app.launchArguments = ["-catalog", "a11yrepresentation"]
        app.launch()
        let rating = app.sliders["Rating"]
        XCTAssertTrue(rating.appears(), app.debugDescription)
        XCTAssertEqual(rating.value as? String, "3")
        XCTAssertFalse(app.buttons["Star 1"].exists)
        XCTAssertTrue(app.windows.firstMatch.frame.contains(rating.frame), "\(rating.frame)")
        rating.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        XCTAssertTrue(app.staticTexts["rating-value"].waitForLabel("5 of 5 stars"), app.staticTexts["rating-value"].label)
        XCTAssertTrue(rating.waitForValue("5"), rating.value as? String ?? "")
    }
}
