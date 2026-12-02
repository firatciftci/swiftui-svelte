import XCTest

final class ClippedUITests: UITestCase {
    func testCutsAScaledCircleAtTheFrameOnlyWhenClipped() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "transforms"]
        app.launch()
        let clipped = app.descendants(matching: .any)["clipped-box"]
        let unclipped = app.descendants(matching: .any)["unclipped-box"]
        waitFor(clipped)
        reveal(clipped)
        let above = clipped.frame.midY - 40
        let overflow = try screenPixel(at: CGPoint(x: unclipped.frame.midX, y: above))
        let cut = try screenPixel(at: CGPoint(x: clipped.frame.midX, y: above))
        XCTAssertTrue(
            overflow[0] > 200 && overflow[2] < 100,
            "The unclipped circle doesn't reach past its frame: \(overflow) at \(unclipped.frame), \(clipped.frame).")
        XCTAssertFalse(cut[0] > 200 && cut[2] < 100, "The clipped circle isn't cut at its frame: \(cut).")
    }
}
