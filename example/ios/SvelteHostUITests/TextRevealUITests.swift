import XCTest

final class TextRevealUITests: UITestCase {
    private func inkedPixels(of element: XCUIElement) throws -> Int {
        let image = try XCTUnwrap(element.screenshot().image.cgImage)
        var data = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let context = try XCTUnwrap(
            CGContext(
                data: &data, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        var inked = 0
        for offset in stride(from: 0, to: data.count, by: 4) where Int(data[offset]) + Int(data[offset + 1]) + Int(data[offset + 2]) < 300 {
            inked += 1
        }
        return inked
    }

    func testRevealsTextAsItsProgressAnimates() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "txt"]
        app.launch()
        let text = app.staticTexts["reveal-text"]
        waitFor(text)
        let hidden = try inkedPixels(of: text)
        app.buttons["reveal-button"].tap()
        var samples: Array<Int> = []
        let end = Date.now.addingTimeInterval(4.5)
        while Date.now < end { samples.append(try inkedPixels(of: text)) }
        let shown = try inkedPixels(of: text)
        XCTAssertGreaterThan(shown, 500, "The revealed text has no ink.")
        XCTAssertLessThan(hidden, shown / 50, "The text showed before the reveal: \(hidden) of \(shown) pixels.")
        XCTAssertTrue(
            samples.contains { $0 > shown / 10 && $0 < shown * 8 / 10 },
            "The reveal jumped instead of animating: \(samples) of \(shown) pixels.")
        XCTAssertTrue(app.buttons["reveal-button"].waitForLabel("Hide"))
    }
}
