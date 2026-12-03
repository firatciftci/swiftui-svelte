import XCTest

final class EnvironmentUITests: UITestCase {
    func testOverridesTheEnvironmentForASubtree() {
        tab("Playground")
        let section = app.buttons["Environment"]
        scroll(to: section, attempts: 12)
        section.tap()
        let large = app.staticTexts["large-text"]
        scroll(to: large)
        waitFor(large)
        XCTAssertGreaterThan(large.frame.height, app.staticTexts["regular-text"].frame.height * 1.5)
        XCTAssertTrue(app.staticTexts["This card always uses dark mode"].exists)
        let glass = app.images["glass-eraser"]
        scroll(to: glass)
        XCTAssertTrue(glass.exists)
        app.buttons["Tap for a success haptic"].tap()
        attachScreenshot("environment")
    }
}
