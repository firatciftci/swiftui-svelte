import XCTest

final class SymbolEffectUITests: UITestCase {
    func testDrawsInAnAppearingSymbolAndHidesItWhenInactive() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-icon"]
        app.launch()
        let symbol = app.descendants(matching: .any)["appear-symbol"]
        waitFor(symbol)
        let center = CGPoint(x: symbol.frame.midX, y: symbol.frame.midY)
        let isRed = { (pixel: Array<Int>) in pixel[0] > 200 && pixel[1] < 100 && pixel[2] < 100 }
        func redPixels() throws -> Int {
            var count = 0
            for dx in stride(from: -12.0, through: 12.0, by: 3) {
                for dy in stride(from: -12.0, through: 12.0, by: 3)
                where isRed(try screenPixel(at: CGPoint(x: center.x + dx, y: center.y + dy))) {
                    count += 1
                }
            }
            return count
        }
        sleep(2)
        XCTAssertGreaterThan(try redPixels(), 3, "The appearing symbol never showed up")
        app.buttons["appear-toggle"].tap()
        sleep(2)
        XCTAssertEqual(try redPixels(), 0, "The symbol didn't hide when active turned false")
        app.buttons["appear-toggle"].tap()
        sleep(2)
        XCTAssertGreaterThan(try redPixels(), 3, "The symbol didn't come back when active turned true")
    }

    func testDrawsAnIconFromEachSetAtItsSize() throws {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-icon"]
        app.launch()
        let labels = [
            "Lucide heart", "Lucide star, thin", "Hugeicons heart", "Material Symbols heart", "App logo",
            "Heart, with an SF Symbol on iOS",
        ]
        var centers: Array<CGFloat> = []
        for label in labels {
            let icon = app.descendants(matching: .any)[label]
            waitFor(icon)
            XCTAssertGreaterThan(icon.frame.width, 24, "\(label) is too small")
            XCTAssertLessThanOrEqual(icon.frame.width, 34.5, "\(label) is wider than its size")
            centers.append(icon.frame.midX)
        }
        let vectors = centers.dropLast()
        for (left, right) in zip(vectors, vectors.dropFirst()) {
            XCTAssertEqual(right - left, 54, accuracy: 2, "Icons aren't laid out 34 points wide with 20 points between them")
        }
        let heart = app.descendants(matching: .any)["Hugeicons heart"].frame
        var red = 0
        for dx in stride(from: 2.0, through: heart.width - 2, by: 2) {
            for dy in stride(from: 2.0, through: heart.height - 2, by: 2) {
                let pixel = try screenPixel(at: CGPoint(x: heart.minX + dx, y: heart.minY + dy))
                if pixel[0] > 200, pixel[1] < 100, pixel[2] < 100 { red += 1 }
            }
        }
        XCTAssertGreaterThan(red, 5, "The Hugeicons heart didn't draw in red")
    }
}
