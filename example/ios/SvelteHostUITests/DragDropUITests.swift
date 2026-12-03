import XCTest

final class DragDropUITests: UITestCase {
    private func open(_ page: String) {
        app.terminate()
        app.launchArguments = ["-catalog", page]
        app.launch()
    }

    private func drag(_ source: XCUIElement, onto target: XCUIElement) {
        waitFor(source)
        source.press(forDuration: 1.2, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: 1)
    }

    func testDropsAnObjectFromOneElementOntoAnother() {
        open("drag-and-drop")
        let contents = app.staticTexts["basket-contents"]
        drag(app.staticTexts["fruit-Apple"], onto: contents)
        XCTAssertTrue(contents.waitForLabel("Apple"), "The basket didn't get the apple: \(contents.label).")
        XCTAssertTrue(app.staticTexts["basket-highlights"].waitForLabel("Highlights: 1"), "The basket didn't highlight once.")
        drag(app.staticTexts["fruit-Plum"], onto: contents)
        XCTAssertTrue(contents.waitForLabel("Apple, Plum"), "The basket didn't get the plum: \(contents.label).")
    }

    func testDropsAStringPayload() {
        open("drag-and-drop")
        let contents = app.staticTexts["basket-contents"]
        drag(app.staticTexts["fruit-word"], onto: contents)
        XCTAssertTrue(contents.waitForLabel("Banana"), "The basket didn't get the string: \(contents.label).")
    }

    func testDragsWithACustomPreview() {
        open("sn-drag-image")
        let status = app.staticTexts["board-status"]
        drag(app.descendants(matching: .any)["ticket"].firstMatch, onto: status)
        XCTAssertTrue(status.waitForLabel("Moved Ticket 42 to the board"), "The board didn't get the ticket: \(status.label).")
    }
}
