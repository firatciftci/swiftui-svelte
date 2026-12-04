import XCTest

final class SonnerUITests: UITestCase {
    override func setUp() {
        continueAfterFailure = false
        app.launchArguments = ["-catalog", "sonner"]
        app.launch()
    }

    func testShowsToastsAndDismissesThem() {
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

    func testDragsAToastAwaySideways() {
        app.buttons["Message"].tap()
        let message = app.staticTexts["Link copied"]
        XCTAssertTrue(message.appears())
        let start = message.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        start.press(forDuration: 0.1, thenDragTo: start.withOffset(CGVector(dx: -160, dy: 0)))
        XCTAssertTrue(message.disappears(timeout: 1.5))
    }

    func testDragsAToastAwayTowardTheEdge() {
        app.buttons["Message"].tap()
        let message = app.staticTexts["Link copied"]
        XCTAssertTrue(message.appears())
        let start = message.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        start.press(forDuration: 0.1, thenDragTo: start.withOffset(CGVector(dx: 0, dy: 90)))
        XCTAssertTrue(message.disappears(timeout: 1.5))
    }

    func testClosesAnUndraggedToastAfterItsDuration() {
        app.buttons["Message"].tap()
        let message = app.staticTexts["Link copied"]
        XCTAssertTrue(message.appears())
        XCTAssertFalse(message.disappears(timeout: 2.5))
        XCTAssertTrue(message.disappears(timeout: 4))
    }
}
