import XCTest

final class SonnerUITests: UITestCase {
    func testShowsToastsAndDismissesThem() {
        app.terminate()
        app.launchArguments = ["-catalog", "sonner"]
        app.launch()

        app.buttons["Message"].tap()
        let message = app.staticTexts["Link copied"]
        XCTAssertTrue(message.appears())
        XCTAssertGreaterThan(message.frame.midY, app.buttons["Promise"].frame.maxY)
        app.buttons["Success"].tap()
        let saved = app.staticTexts["Saved"]
        XCTAssertTrue(saved.appears())

        app.buttons["Dismiss all"].tap()
        XCTAssertTrue(message.disappears())
        XCTAssertTrue(saved.disappears())
    }
}
