import XCTest

final class KeyboardUITests: UITestCase {
    private func openKeyboard() {
        app.terminate()
        app.launchArguments = ["-catalog", "keyboard"]
        app.launch()
    }

    func testRunsButtonsFromTheirKeyboardShortcuts() {
        openKeyboard()
        let result = app.staticTexts["shortcut-result"]
        waitFor(result)
        app.typeKey("s", modifierFlags: .command)
        XCTAssertTrue(result.waitForLabel("Saves: 1, closes: 0"), "Command-S didn't press Save: \(result.label).")
        app.typeKey(".", modifierFlags: .command)
        XCTAssertTrue(result.waitForLabel("Saves: 1, closes: 1"), "Command-period didn't press the cancel button: \(result.label).")
        app.typeKey("s", modifierFlags: [])
        sleep(1)
        XCTAssertEqual(result.label, "Saves: 1, closes: 1", "S without Command pressed Save.")
    }

    func testSendsKeyPressesToTheFocusedElement() {
        openKeyboard()
        let result = app.staticTexts["keypress-result"]
        waitFor(result)
        app.typeKey(XCUIKeyboardKey.rightArrow.rawValue, modifierFlags: [])
        sleep(1)
        XCTAssertEqual(result.label, "Position: 0, last key: none", "The track got a key press before it had focus.")
        app.buttons["Focus the track"].tap()
        app.typeKey(XCUIKeyboardKey.rightArrow.rawValue, modifierFlags: [])
        XCTAssertTrue(result.waitForLabel("Position: 1, last key: ArrowRight"), "The focused track didn't get →: \(result.label).")
        app.typeKey(XCUIKeyboardKey.leftArrow.rawValue, modifierFlags: .shift)
        XCTAssertTrue(result.waitForLabel("Position: 0, last key: shift+ArrowLeft"), "The track didn't get Shift-←: \(result.label).")
        app.typeKey(XCUIKeyboardKey.leftArrow.rawValue, modifierFlags: [])
        XCTAssertTrue(result.waitForLabel("Position: -1, last key: ArrowLeft"), "The track didn't get ←: \(result.label).")
        app.typeKey("x", modifierFlags: [])
        sleep(1)
        XCTAssertEqual(result.label, "Position: -1, last key: ArrowLeft", "The track handled a key outside its keys.")
    }

    func testSubmitsAFormButNotTheFieldsInItsSubmitScope() {
        openKeyboard()
        let result = app.staticTexts["submit-result"]
        let name = app.textFields["name-field"]
        waitFor(name)
        name.tap()
        name.typeText("Ada\n")
        XCTAssertTrue(result.waitForLabel("Saved: Ada, searches: 0"), "The form didn't submit the name: \(result.label).")
        let search = app.textFields["search-field"]
        search.tap()
        search.typeText("swift\n")
        XCTAssertTrue(result.waitForLabel("Saved: Ada, searches: 1"), "The search didn't submit on its own: \(result.label).")
        sleep(1)
        XCTAssertEqual(result.label, "Saved: Ada, searches: 1", "The search field's Return also submitted the form.")
    }
}
