import XCTest

final class TipUITests: UITestCase {
    func testShowsATipUntilTheUserClosesIt() {
        launch(["-resetStorage", "-catalog", "ios:tip"])
        let title = app.staticTexts["Save favorites"]
        waitFor(title)
        app.buttons["Learn more"].tap()
        XCTAssertTrue(app.staticTexts["tip-action"].waitForLabel("Action: learn"))
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(title.disappears())

        launch(["-catalog", "ios:tip"])
        waitFor(app.staticTexts["tip-action"])
        XCTAssertFalse(title.appears(timeout: 2))
    }

    func testRetiresATipOnceTheUserDoesWhatItSuggests() {
        launch(["-resetStorage", "-catalog", "ios:tip"])
        let title = app.staticTexts["Save favorites"]
        waitFor(title)
        app.buttons["Save to favorites"].tap()
        XCTAssertTrue(title.disappears())
    }

    func testPointsAPopoverTipAtAnElement() {
        launch(["-resetStorage", "-catalog", "tips"])
        waitFor(app.staticTexts["Share a page"])
        app.buttons["Maybe later"].tap()
        XCTAssertTrue(app.staticTexts["popover-tip-action"].waitForLabel("Action: later"))
    }
}
