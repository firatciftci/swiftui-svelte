import XCTest

final class AccessibilityUITests: UITestCase {
    func testDescribesElementsToAccessibility() {
        tab("Playground")
        let section = app.buttons["Accessibility"]
        scroll(to: section, attempts: 12)
        section.tap()

        let rating = app.descendants(matching: .any)["rating"]
        scroll(to: rating)
        waitFor(rating)
        XCTAssertEqual(rating.label, "Rating")
        XCTAssertEqual(rating.value as? String, "3 of 5 stars")

        let grouped = app.otherElements["grouped"]
        scroll(to: app.buttons["grouped-second"])
        waitFor(grouped)
        XCTAssertEqual(grouped.label, "Grouped controls")
        XCTAssertTrue(grouped.buttons["grouped-first"].exists)
        XCTAssertTrue(grouped.buttons["grouped-second"].exists)
        XCTAssertTrue(grouped.staticTexts["Grouped controls"].exists)
        attachScreenshot("accessibility")
    }
}
