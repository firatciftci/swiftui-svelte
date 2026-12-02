import XCTest

final class ImageDownsampleUITests: UITestCase {
    func testDecodesABundledFileAtItsDownsampledSize() {
        app.terminate()
        app.launchArguments = ["-catalog", "imageview"]
        app.launch()
        let logo = app.images["downsampled-logo"]
        waitFor(logo)
        XCTAssertEqual(logo.frame.height, 16, accuracy: 0.5, "\(logo.frame)")
        XCTAssertEqual(logo.frame.width, 16 * 161 / 192, accuracy: 0.5, "\(logo.frame)")
        XCTAssertEqual(logo.label, "Downsampled logo")
    }
}
