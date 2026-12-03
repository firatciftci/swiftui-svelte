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

    func testLaysOutGridsAndBuildsAScrollingGridLazily() {
        app.terminate()
        app.launchArguments = ["-catalog", "div"]
        app.launch()
        let price = app.staticTexts["price-heading"]
        waitFor(price)
        XCTAssertGreaterThan(price.frame.minX, app.staticTexts["Plan"].frame.maxX)
        XCTAssertEqual(price.frame.minY, app.staticTexts["Plan"].frame.minY, accuracy: 1)
        let first = app.staticTexts["cell-1"]
        let second = app.staticTexts["cell-2"]
        waitFor(first)
        XCTAssertEqual(second.frame.midY, first.frame.midY, accuracy: 1)
        XCTAssertGreaterThan(second.frame.minX, first.frame.maxX)
        XCTAssertGreaterThanOrEqual(first.frame.width, 64)
        XCTAssertFalse(app.staticTexts["cell-90"].exists, "The grid built a cell that's far off screen.")
    }
}
