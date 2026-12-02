import XCTest

final class BackgroundExtensionUITests: UITestCase {
    func testExtendsTheHeroImageUnderTheBars() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "liquid-glass"]
        app.launch()
        let logo = app.images["Svelte Native logo"]
        let bar = app.navigationBars.firstMatch
        waitFor(logo)
        waitFor(bar)
        sleep(1)
        let under = try screenPixel(at: CGPoint(x: bar.frame.midX, y: bar.frame.maxY - 8))
        XCTAssertTrue(
            under[0] > 200 && under[2] < 180,
            "The hero image isn't extended under the navigation bar: \(under) at \(bar.frame.maxY - 8).")
    }
}
