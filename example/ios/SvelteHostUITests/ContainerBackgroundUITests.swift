import XCTest

final class ContainerBackgroundUITests: UITestCase {
    func testFillsTheNavigationContainerBehindTheListAndTheBar() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-screen"]
        app.launch()
        let row = app.staticTexts["The Odyssey"]
        let bar = app.navigationBars.firstMatch
        waitFor(row)
        waitFor(bar)
        sleep(1)
        let isMint = { (pixel: Array<Int>, margin: Int) in pixel[1] - pixel[0] > margin && pixel[2] - pixel[0] > margin }
        let beside = try screenPixel(at: CGPoint(x: 6, y: row.frame.midY))
        XCTAssertTrue(isMint(beside, 60), "The container background doesn't show beside the rows: \(beside).")
        let below = try screenPixel(at: CGPoint(x: app.frame.midX, y: app.frame.maxY - 160))
        XCTAssertTrue(isMint(below, 60), "The container background doesn't show below the rows: \(below).")
        let under = try screenPixel(at: CGPoint(x: bar.frame.minX + 8, y: bar.frame.midY))
        XCTAssertTrue(isMint(under, 15), "The container background doesn't show under the navigation bar: \(under).")
    }

    func testGivesEveryScreenInTheStackItsBackground() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-stack"]
        app.launch()
        let pears = app.buttons["Pears"]
        waitFor(pears)
        pears.tap()
        let text = app.staticTexts["Pears are in season."]
        waitFor(text)
        sleep(1)
        let behind = try screenPixel(at: CGPoint(x: app.frame.midX, y: text.frame.maxY + 120))
        XCTAssertTrue(
            behind[0] - behind[2] > 100, "The pushed screen doesn't have the stack's container background: \(behind).")
    }
}
