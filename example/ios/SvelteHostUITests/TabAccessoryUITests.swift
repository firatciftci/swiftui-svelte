import XCTest

final class TabAccessoryUITests: UITestCase {
    func testMovesTheBottomAccessoryIntoTheTabBarWhenItShrinks() throws {
        try XCTSkipIf(UIDevice.current.userInterfaceIdiom == .pad, "the tab bar shrinks only on iPhone")
        app.terminate()
        app.launchArguments = ["-catalog", "ios:tab-accessory"]
        app.launch()
        let placement = app.staticTexts["accessory-placement"]
        waitFor(placement)
        XCTAssertTrue(placement.waitForLabel("expanded"), placement.label)
        XCTAssertTrue(app.staticTexts["The Catalog Band"].exists)
        let window = app.windows.firstMatch
        window.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7))
            .press(forDuration: 0.05, thenDragTo: window.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2)))
        XCTAssertTrue(placement.waitForLabel("inline"), placement.label)
        XCTAssertFalse(app.staticTexts["The Catalog Band"].exists)
    }
}
