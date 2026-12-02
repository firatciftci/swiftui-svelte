import XCTest

final class HingeUITests: UITestCase {
    func testShowsTheHingeOnlyOnAFoldableIPhone() {
        tab("Settings")
        let width = app.staticTexts["Width"]
        waitFor(app.staticTexts["3 to-dos a day"])
        for _ in 0..<6 where !width.isHittable { app.swipeUp() }
        XCTAssertTrue(width.isHittable)
        let hinge = app.staticTexts["Hinge"]
        guard ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] == "iPhone19,4" else {
            XCTAssertFalse(hinge.exists)
            return
        }
        XCTAssertTrue(hinge.appears(timeout: 5))
        let value = app.staticTexts.matching(NSPredicate(format: "label ENDSWITH '°'")).firstMatch
        XCTAssertTrue(value.exists)
        XCTAssertTrue(value.label.hasPrefix("closed "), value.label)
    }
}
