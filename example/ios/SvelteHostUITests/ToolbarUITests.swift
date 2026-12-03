import XCTest

final class ToolbarUITests: UITestCase {
    func testRunsTheItemsOfACustomizableToolbar() {
        app.terminate()
        app.launchArguments = ["-catalog", "toolbar-roles"]
        app.launch()
        let style = app.staticTexts["text-style"]
        waitFor(style)
        XCTAssertTrue(app.buttons["Add one"].firstMatch.exists, app.debugDescription)
        let more = app.buttons["More"].firstMatch
        XCTAssertTrue(more.appears(), app.debugDescription)
        more.tap()
        let bold = app.buttons["Bold"].firstMatch
        XCTAssertTrue(bold.appears(), app.debugDescription)
        bold.tap()
        XCTAssertTrue(style.waitForLabel("Style: Bold"), style.label)
    }
}
