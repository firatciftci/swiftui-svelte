import XCTest

final class DrawingGroupUITests: UITestCase {
    func testCutsOffWhatADrawingGroupDrawsOutsideItsFrame() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "color-and-style"]
        app.launch()
        let group = app.descendants(matching: .any)["clipped-group"]
        waitFor(group)
        reveal(group)
        let frame = group.frame
        let inside = try red(at: CGPoint(x: frame.minX + 44, y: frame.midY))
        let outside = try red(at: CGPoint(x: frame.minX + 60, y: frame.midY))
        XCTAssertTrue(inside, "The square inside the group isn't drawn.")
        XCTAssertFalse(outside, "The square outside the group isn't cut off.")
    }

    private func red(at point: CGPoint) throws -> Bool {
        let pixel = try screenPixel(at: point)
        return pixel[0] > 200 && pixel[1] < 80 && pixel[2] < 80
    }
}
