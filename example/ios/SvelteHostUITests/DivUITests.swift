import XCTest

final class DivUITests: UITestCase {
    func testMovesTheSameTilesFromAColumnIntoARow() {
        app.terminate()
        app.launchArguments = ["-catalog", "div"]
        app.launch()
        let one = app.staticTexts["tile-One"]
        let two = app.staticTexts["tile-Two"]
        let created = app.staticTexts["tiles-created"]
        waitFor(one)
        XCTAssertTrue(created.waitForLabel("Tiles created: 3"))
        XCTAssertGreaterThan(two.frame.minY, one.frame.maxY)
        XCTAssertEqual(two.frame.minX, one.frame.minX, accuracy: 1)

        app.buttons["Switch layout"].tap()
        settle(two)
        XCTAssertGreaterThan(two.frame.minX, one.frame.maxX)
        XCTAssertEqual(two.frame.minY, one.frame.minY, accuracy: 1)
        XCTAssertEqual(created.label, "Tiles created: 3")
    }
}
