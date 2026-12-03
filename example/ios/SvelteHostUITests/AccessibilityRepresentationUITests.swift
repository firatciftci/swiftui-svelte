import XCTest

final class AccessibilityRepresentationUITests: UITestCase {
    func testReadsARowOfStarButtonsAsOneSlider() {
        app.terminate()
        app.launchArguments = ["-catalog", "accessibility"]
        app.launch()
        let rating = app.descendants(matching: .any)["rating"].firstMatch
        XCTAssertTrue(rating.appears(), app.debugDescription)
        XCTAssertEqual(rating.label, "Rating")
        XCTAssertEqual(rating.value as? String, "3 of 5 stars")
        rating.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        XCTAssertTrue(rating.waitForValue("5 of 5 stars"), rating.value as? String ?? "")
    }
}
