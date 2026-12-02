import XCTest

final class ZoomUITests: UITestCase {
    func testZoomsASheetOutOfTheCardThatOpensItAndBackIntoIt() {
        app.terminate()
        app.launchArguments = ["-catalog", "animation"]
        app.launch()
        let card = app.buttons["zoom-card"]
        waitFor(card)
        if !card.isHittable { app.swipeUp() }
        XCTAssertTrue(card.waitForHittable())
        card.tap()
        let sheet = app.staticTexts["Zoomed in"]
        XCTAssertTrue(sheet.appears())
        app.buttons["Close"].tap()
        XCTAssertTrue(sheet.disappears())
        XCTAssertTrue(card.waitForHittable())
    }
}
