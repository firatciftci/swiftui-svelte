import XCTest

final class NavigationLinkUITests: UITestCase {
    func testPushesAndPopsScreensFromLinkRows() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-stack"]
        app.launch()
        let pears = app.buttons["Pears"]
        waitFor(pears)
        pears.tap()
        let detail = app.staticTexts["Pears are in season."]
        waitFor(detail)
        XCTAssertTrue(app.navigationBars["Pears"].exists)
        app.navigationBars.buttons["Fruits"].tap()
        XCTAssertTrue(detail.disappears())
        waitFor(app.buttons["Plums"])
        app.buttons["Plums"].tap()
        waitFor(app.staticTexts["Plums are in season."])
        app.navigationBars.buttons["Fruits"].tap()
        waitFor(pears)
        pears.tap()
        waitFor(detail)
    }

    func testFollowsLinksTwoScreensDeep() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-link"]
        app.launch()
        let documents = app.buttons["Documents"]
        waitFor(documents)
        documents.tap()
        let archive = app.buttons["Archive"]
        waitFor(archive)
        archive.tap()
        waitFor(app.navigationBars["Documents archive"])
        app.navigationBars.buttons["Documents"].tap()
        waitFor(archive)
        app.navigationBars.buttons["Files"].tap()
        waitFor(app.buttons["Photos"])
        app.buttons["Photos"].tap()
        waitFor(app.navigationBars["Photos"])
    }
}
