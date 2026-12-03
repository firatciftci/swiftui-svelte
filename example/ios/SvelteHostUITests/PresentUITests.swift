import XCTest

final class PresentUITests: UITestCase {
    func testPresentsAndClosesStackedDialogs() {
        app.terminate()
        app.launchArguments = ["-catalog", "present"]
        app.launch()
        let status = app.staticTexts["present-status"]
        waitFor(status)
        XCTAssertEqual(status.label, "No dialog has closed yet.")
        let outside = app.windows.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2))

        app.buttons["Discard the draft"].tap()
        let title = app.staticTexts["Discard this draft?"]
        XCTAssertTrue(title.appears())
        outside.tap()
        XCTAssertTrue(app.staticTexts["The discard dialog closed."].appears())
        XCTAssertFalse(title.exists)

        app.buttons["Rename the list"].tap()
        let field = app.textFields["rename-field"]
        XCTAssertTrue(field.appears())
        outside.tap()
        XCTAssertTrue(field.exists)
        XCTAssertEqual(status.label, "The discard dialog closed.")

        field.tap()
        let done = app.toolbars.buttons["Done"]
        XCTAssertTrue(done.appears())
        done.tap()
        XCTAssertTrue(app.keyboards.firstMatch.disappears())

        app.buttons["Cancel"].tap()
        XCTAssertTrue(app.staticTexts["Discard the new name?"].appears())
        app.buttons["Keep the new name"].tap()
        XCTAssertTrue(app.staticTexts["Discard the new name?"].disappears())
        XCTAssertTrue(field.exists)

        app.buttons["Cancel"].tap()
        app.buttons["Discard it"].tap()
        XCTAssertTrue(app.staticTexts["The rename dialog closed."].appears())
        XCTAssertFalse(field.exists)
        XCTAssertFalse(app.staticTexts["Tapping outside doesn't close this dialog."].exists)
    }
}
