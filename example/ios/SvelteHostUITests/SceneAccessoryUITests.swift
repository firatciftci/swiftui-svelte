import XCTest

final class SceneAccessoryUITests: UITestCase {
    func testKeepsTheSceneAccessoryOutOfTheAppWindow() {
        app.terminate()
        app.launchArguments = ["-catalog", "ios:scene-accessory"]
        app.launch()
        let availability = app.staticTexts["accessory-availability"]
        waitFor(availability)
        RunLoop.current.run(until: .now + 1)
        XCTAssertEqual(availability.label, "No external display is connected.")
        XCTAssertFalse(app.staticTexts["accessory-content"].exists)
        let toggle = app.switches["accessory-enabled"]
        XCTAssertEqual(toggle.value as? String, "1")
        toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        XCTAssertTrue(toggle.waitForValue("0"), String(describing: toggle.value))
        XCTAssertFalse(app.staticTexts["accessory-content"].exists)
        XCTAssertEqual(app.state, .runningForeground)
    }
}
