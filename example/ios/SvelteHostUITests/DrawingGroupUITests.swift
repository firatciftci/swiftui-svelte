import XCTest

extension SvelteHostUITests {
    func testCutsOffWhatADrawingGroupDrawsOutsideItsFrame() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "color-and-style"]
        app.launch()
        let group = app.descendants(matching: .any)["clipped-group"]
        waitFor(group)
        if !group.isHittable { app.swipeUp() }
        settle(group)
        let frame = group.frame
        let inside = try red(at: CGPoint(x: frame.minX + 44, y: frame.midY))
        let outside = try red(at: CGPoint(x: frame.minX + 60, y: frame.midY))
        XCTAssertTrue(inside, "The square inside the group isn't drawn.")
        XCTAssertFalse(outside, "The square outside the group isn't cut off.")
    }

    private func red(at point: CGPoint) throws -> Bool {
        let image = XCUIScreen.main.screenshot().image
        let cgImage = try XCTUnwrap(image.cgImage)
        var pixel: Array<UInt8> = [0, 0, 0, 0]
        let space = CGColorSpaceCreateDeviceRGB()
        let context = try XCTUnwrap(
            CGContext(
                data: &pixel, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: space,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        let x = point.x * image.scale
        let y = point.y * image.scale
        context.draw(
            cgImage, in: CGRect(x: -x, y: y - CGFloat(cgImage.height) + 1, width: CGFloat(cgImage.width), height: CGFloat(cgImage.height)))
        return pixel[0] > 200 && pixel[1] < 80 && pixel[2] < 80
    }
}
