import XCTest

final class ContextMenuUITests: UITestCase {
    override func setUp() {
        super.setUp()
        app.terminate()
        app.launchArguments = ["-catalog", "sn-context-menu"]
        app.launch()
    }

    func testOpensItsChildrenAsAMenu() {
        let report = app.staticTexts["report"]
        XCTAssertTrue(report.appears(), app.debugDescription)
        report.press(forDuration: 1.2)
        let pin = app.buttons["Pin"]
        XCTAssertTrue(pin.appears(), app.debugDescription)
        XCTAssertTrue(app.buttons["Delete"].exists)
        pin.tap()
        XCTAssertTrue(app.staticTexts["menu-status"].waitForLabel("Pinned, Nothing opened yet"), app.staticTexts["menu-status"].label)
    }

    func testShowsTheSlottedPreviewAboveTheMenu() {
        let photo = app.staticTexts["Touch and hold for a preview"]
        XCTAssertTrue(photo.appears(), app.debugDescription)
        XCTAssertFalse(app.staticTexts["Beach.jpg"].exists)
        photo.press(forDuration: 1.2)
        XCTAssertTrue(app.staticTexts["Beach.jpg"].appears(), app.debugDescription)
        app.buttons["Open"].tap()
        XCTAssertTrue(app.staticTexts["menu-status"].waitForLabel("Not pinned, Opened Beach.jpg"), app.staticTexts["menu-status"].label)
    }
}
