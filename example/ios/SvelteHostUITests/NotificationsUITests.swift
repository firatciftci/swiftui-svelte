import XCTest

final class NotificationsUITests: UITestCase {
    func testOpensTheRouteOfATappedNotification() {
        app.terminate()
        app.launchArguments = ["-catalog", "notifications"]
        app.launch()
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        XCTAssertTrue(
            app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@ AND label != %@", "Permission: ", "Permission: unknown"))
                .firstMatch.appears(timeout: 180),
            "The notification center never answered the app's settings request."
        )
        app.buttons["Allow notifications"].tap()
        let allow = springboard.alerts.buttons["Allow"]
        if allow.waitForExistence(timeout: 10) { allow.tap() }
        waitFor(app.staticTexts["Permission: granted"])
        app.buttons["Notify me in 2 seconds"].tap()
        let error = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "Last error")).firstMatch
        XCTAssertTrue(app.staticTexts["Scheduled: 1"].waitForExistence(timeout: 5), "The notification wasn't scheduled. \(error.label)")
        let banner = springboard.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS %@", "A to-do is waiting")).firstMatch
        XCTAssertTrue(banner.waitForExistence(timeout: 15), "The notification didn't show a banner.")
        waitFor(app.staticTexts["Arrived while open: 1"])
        banner.tap()
        waitFor(app.navigationBars["Render Svelte with SwiftUI"])
        XCTAssertTrue(app.tabBars.buttons["To-dos"].isSelected)
    }
}
