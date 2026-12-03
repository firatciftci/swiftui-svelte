import XCTest

final class ShaderUITests: UITestCase {
    func testRecolorsAnImageWithAMetalColorShader() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "shaders"]
        app.launch()
        let logo = app.images["Svelte Native logo in duotone"]
        waitFor(logo)
        let frame = logo.frame
        var green = 0
        var orange = 0
        for column in stride(from: frame.minX + 4, to: frame.maxX - 4, by: 6) {
            for row in stride(from: frame.minY + 4, to: frame.maxY - 4, by: 6) {
                let pixel = try screenPixel(at: CGPoint(x: column, y: row))
                if pixel[1] > 180, pixel[0] < 90, pixel[2] < 90 { green += 1 }
                if pixel[0] > 200, pixel[1] < 160, pixel[2] < 100 { orange += 1 }
            }
        }
        XCTAssertGreaterThan(green, 10, "The duotone shader didn't turn the logo's light parts green in \(frame).")
        XCTAssertEqual(orange, 0, "The logo still has its own orange, so the shader didn't run.")
    }
}
