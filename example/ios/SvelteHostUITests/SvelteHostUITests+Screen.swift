import XCTest

extension SvelteHostUITests {
    func reveal(_ element: XCUIElement, attempts: Int = 8) {
        scroll(to: element, attempts: attempts)
        for _ in 0..<attempts where element.frame.maxY > app.frame.maxY - 140 {
            app.swipeUp()
            settle(element)
        }
    }

    func screenPixel(at point: CGPoint) throws -> Array<Int> {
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
        return pixel.map(Int.init)
    }
}
