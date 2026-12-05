import XCTest

final class WarmLaunchUITests: UITestCase {
    func testStartsEveryLaunchFromAFreshApp() {
        let row = app.switches["Render Svelte with SwiftUI"]
        waitFor(row)
        row.tap()
        XCTAssertTrue(row.waitForValue("1"), "\(row.value ?? "nil")")
        tab("Playground")
        let name = app.textFields["Your name"]
        waitFor(name)
        name.tap()
        name.typeText("Ada")
        XCTAssertTrue(app.keyboards.firstMatch.appears())
        app.buttons["Show a sheet"].tap()
        waitFor(app.staticTexts["Hello from a sheet"])

        launch()
        XCTAssertTrue(launchedWarm, "The app relaunched instead of resetting in place.")
        waitFor(row)
        XCTAssertEqual(row.value as? String, "0")
        XCTAssertTrue(app.tabBars.buttons["To-dos"].isSelected)
        XCTAssertFalse(app.staticTexts["Hello from a sheet"].exists)
        XCTAssertFalse(app.keyboards.firstMatch.exists)

        let device = ProcessInfo.processInfo.environment["DEVICE_APPEARANCE"] ?? "light"
        let opposite = device == "dark" ? "light" : "dark"
        launch(["-resetStorage", "-catalog", "mode-watcher"])
        app.buttons[opposite.capitalized].tap()
        waitFor(app.staticTexts["The app is showing \(opposite) mode."])
        launch(["-resetStorage", "-catalog", "mode-watcher"])
        XCTAssertTrue(launchedWarm, "The app relaunched instead of resetting in place.")
        waitFor(app.staticTexts["The app is showing \(device) mode."])
    }
}
