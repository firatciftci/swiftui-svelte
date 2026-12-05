import XCTest

final class TailwindFilterUITests: UITestCase {
    func testDrainsTheColorOfATailwindGrayscaleTile() throws {
        launch(["-resetStorage", "-catalog", "tailwind"])
        let tile = app.descendants(matching: .any)["grayscale-tile"]
        waitFor(tile)
        reveal(tile)
        let original = app.descendants(matching: .any)["original-tile"]
        let red = try screenPixel(at: CGPoint(x: original.frame.midX, y: original.frame.midY))
        XCTAssertGreaterThan(red[0] - red[1], 100, "The original tile isn't red: \(red).")
        let pixel = try screenPixel(at: CGPoint(x: tile.frame.midX, y: tile.frame.midY))
        XCTAssertLessThan(abs(pixel[0] - pixel[1]), 12, "The grayscale tile is still red: \(pixel).")
        XCTAssertLessThan(abs(pixel[1] - pixel[2]), 12, "The grayscale tile is still red: \(pixel).")
        XCTAssertTrue(app.staticTexts["Frosted with backdrop-blur-md"].exists)
    }

    func testCountsAButtonsPaddingAsPartOfTheButton() {
        launch(["-resetStorage", "-catalog", "tailwind-native"])
        let star = app.buttons["favorite"]
        waitFor(star)
        XCTAssertGreaterThanOrEqual(star.frame.width, 32, "The p-2 padding isn't part of the button: \(star.frame).")
        XCTAssertGreaterThanOrEqual(star.frame.height, 32, "The p-2 padding isn't part of the button: \(star.frame).")
    }
}
