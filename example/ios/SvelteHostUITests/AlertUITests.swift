import XCTest

final class AlertUITests: UITestCase {
    func testTypesIntoATextFieldInAnAlert() {
        app.terminate()
        app.launchArguments = ["-resetStorage", "-catalog", "dialog"]
        app.launch()
        let name = app.staticTexts["album-name"]
        XCTAssertTrue(name.waitForLabel("Album: Lisbon"))
        app.buttons["Rename album"].tap()
        let alert = app.alerts["Rename the album"]
        waitFor(alert)
        let field = alert.textFields.firstMatch
        waitFor(field)
        XCTAssertEqual(field.value as? String, "Lisbon")
        field.tap()
        field.typeText(" and Porto")
        alert.buttons["Rename"].tap()
        XCTAssertTrue(name.waitForLabel("Album: Lisbon and Porto"), name.label)
    }
}
