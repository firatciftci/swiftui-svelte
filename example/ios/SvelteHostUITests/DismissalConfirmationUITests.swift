import XCTest

final class DismissalConfirmationUITests: UITestCase {
    func testAsksBeforeASwipeDiscardsAnEditedSheet() {
        app.terminate()
        app.launchArguments = ["-catalog", "dismissalconfirmation"]
        app.launch()
        let outcome = app.staticTexts["draft-outcome"]
        let field = app.textFields["draft-field"]
        let title = app.navigationBars["New note"]
        let open = app.buttons["Write a note"]
        let discard = app.buttons["Discard"]
        waitFor(outcome)
        func dragDown() {
            title.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
                .press(
                    forDuration: 0.3, thenDragTo: app.windows.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.95)),
                    withVelocity: .slow, thenHoldForDuration: 0.3)
        }
        func reopen() {
            XCTAssertTrue(title.disappears(timeout: 5))
            sleep(1)
            open.tap()
            waitFor(field)
        }

        open.tap()
        waitFor(field)
        XCTAssertEqual(field.value as? String, "Buy milk")
        dragDown()
        if !discard.waitForExistence(timeout: 2) { dragDown() }
        waitFor(discard)
        XCTAssertTrue(app.staticTexts["Discard this note?"].exists)
        XCTAssertTrue(app.staticTexts["The note hasn't been saved."].exists)
        if app.buttons["Keep editing"].exists {
            app.buttons["Keep editing"].tap()
        } else {
            app.windows.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1)).tap()
        }
        XCTAssertTrue(outcome.waitForLabel("kept"), outcome.label)
        XCTAssertTrue(discard.disappears(timeout: 5))
        XCTAssertTrue(title.exists)
        XCTAssertEqual(field.value as? String, "Buy milk")

        dragDown()
        waitFor(discard)
        discard.tap()
        XCTAssertTrue(outcome.waitForLabel("discarded"), outcome.label)
        reopen()
        XCTAssertNotEqual(field.value as? String, "Buy milk")

        dragDown()
        reopen()

        let top = title.frame.minY
        app.collectionViews.firstMatch.swipeUp()
        sleep(1)
        XCTAssertEqual(title.frame.minY, top, accuracy: 1, "the content scrolls instead of growing the sheet")
    }
}
