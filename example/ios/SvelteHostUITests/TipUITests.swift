import XCTest

final class TipUITests: UITestCase {
    func testShowsATipUntilTheUserClosesIt() {
        app.terminate()
        app.launchArguments = ["-resetStorage", "-catalog", "ios:tip"]
        app.launch()
        let title = app.staticTexts["Save favorites"]
        waitFor(title)
        app.buttons["Learn more"].tap()
        XCTAssertTrue(app.staticTexts["tip-action"].waitForLabel("Action: learn"))
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(title.disappears())

        app.terminate()
        app.launchArguments = ["-catalog", "ios:tip"]
        app.launch()
        waitFor(app.staticTexts["tip-action"])
        XCTAssertFalse(title.appears(timeout: 2))
    }

    func testRetiresATipOnceTheUserDoesWhatItSuggests() {
        app.terminate()
        app.launchArguments = ["-resetStorage", "-catalog", "ios:tip"]
        app.launch()
        let title = app.staticTexts["Save favorites"]
        waitFor(title)
        app.buttons["Save to favorites"].tap()
        XCTAssertTrue(title.disappears())
    }

    func testPointsAPopoverTipAtAnElement() {
        app.terminate()
        app.launchArguments = ["-resetStorage", "-catalog", "tips"]
        app.launch()
        waitFor(app.staticTexts["Share a page"])
        app.buttons["Maybe later"].tap()
        XCTAssertTrue(app.staticTexts["popover-tip-action"].waitForLabel("Action: later"))
    }
}
