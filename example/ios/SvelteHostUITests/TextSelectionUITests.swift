import XCTest

final class TextSelectionUITests: UITestCase {
    func testReportsAndMovesTheSelectionInATextEditor() {
        app.terminate()
        app.launchArguments = ["-catalog", "texteditor"]
        app.launch()
        let editor = app.textViews["notes"]
        let status = app.staticTexts["notes-selection"]
        waitFor(editor)
        editor.tap()
        editor.typeText("hello")
        XCTAssertTrue(status.waitForLabel("Cursor at 5"), status.label)

        app.buttons["Move to the start"].tap()
        XCTAssertTrue(status.waitForLabel("Cursor at 0"), status.label)
        app.typeText("X")
        XCTAssertTrue(editor.waitForValue("Xhello"), editor.value as? String ?? "")
        XCTAssertTrue(status.waitForLabel("Cursor at 1"), status.label)

        app.buttons["Select all"].tap()
        XCTAssertTrue(status.waitForLabel("Selected 0 to 6"), status.label)
        app.typeText("Y")
        XCTAssertTrue(editor.waitForValue("Y"), editor.value as? String ?? "")

        app.buttons["Insert a signature"].tap()
        XCTAssertTrue(editor.waitForValue("YAda"), editor.value as? String ?? "")
        XCTAssertTrue(status.waitForLabel("Cursor at 4"), status.label)
    }
}
