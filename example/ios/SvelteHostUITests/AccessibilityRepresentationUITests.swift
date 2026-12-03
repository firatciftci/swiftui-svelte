import XCTest

final class AccessibilityRepresentationUITests: UITestCase {
    func testReadsARowOfStarButtonsAsOneSlider() {
        app.terminate()
        app.launchArguments = ["-catalog", "accessibility"]
        app.launch()
        let rating = app.sliders["rating"]
        XCTAssertTrue(rating.appears(), app.debugDescription)
        XCTAssertEqual(rating.label, "Rating")
        XCTAssertEqual(rating.value as? String, "3 of 5 stars")
        XCTAssertEqual(app.descendants(matching: .any)["rating"].buttons.count, 0, app.debugDescription)
        rating.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        XCTAssertTrue(rating.waitForValue("5 of 5 stars"), rating.value as? String ?? "")
    }
}
