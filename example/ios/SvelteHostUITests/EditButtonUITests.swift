import XCTest

final class EditButtonUITests: UITestCase {
    func testTurnsEditModeOnAndOffFromTheToolbar() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-edit-button"]
        app.launch()
        let status = app.staticTexts["edit-status"]
        waitFor(app.staticTexts["The Iliad"])
        XCTAssertEqual(status.label, "Not editing")
        let edit = app.navigationBars.buttons["Edit"]
        waitFor(edit)
        edit.tap()
        XCTAssertTrue(status.waitForLabel("Editing"), "The list didn't report edit mode: \(status.label).")
        let minus = app.images.matching(identifier: "minus.circle.fill").firstMatch
        XCTAssertTrue(minus.appears(), "The rows don't show their delete controls.")
        minus.tap()
        app.buttons["Delete"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["The Iliad"].disappears())
        let done = app.navigationBars.buttons["Done"]
        waitFor(done)
        done.tap()
        XCTAssertTrue(status.waitForLabel("Not editing"), "The list didn't leave edit mode: \(status.label).")
        XCTAssertTrue(app.navigationBars.buttons["Edit"].appears())
    }

    func testTurnsEditModeOnFromAToolbarBesideTheList() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-list"]
        app.launch()
        waitFor(app.staticTexts["Write"])
        let edit = app.navigationBars.buttons["Edit"]
        waitFor(edit)
        edit.tap()
        XCTAssertTrue(
            app.images.matching(identifier: "minus.circle.fill").firstMatch.appears(), "The rows don't show their delete controls.")
        XCTAssertTrue(app.navigationBars.buttons["Done"].appears())
    }
}
