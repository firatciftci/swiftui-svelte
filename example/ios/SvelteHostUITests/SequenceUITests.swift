import XCTest

final class SequenceUITests: UITestCase {
    private func extremes(of element: XCUIElement, for seconds: Double, _ measure: (CGRect) -> CGFloat) -> (CGFloat, CGFloat) {
        var low = CGFloat.greatestFiniteMagnitude
        var high = -CGFloat.greatestFiniteMagnitude
        let end = Date.now.addingTimeInterval(seconds)
        while Date.now < end {
            let value = measure(element.frame)
            low = min(low, value)
            high = max(high, value)
        }
        return (low, high)
    }

    func testBouncesAButtonThroughItsPhasesOnEachTap() {
        app.terminate()
        app.launchArguments = ["-catalog", "sequences"]
        app.launch()
        let button = app.buttons["bounce-button"]
        waitFor(button)
        let rest = button.frame.width
        button.tap()
        let (_, widest) = extremes(of: button, for: 1.2) { $0.width }
        XCTAssertGreaterThan(widest, rest * 1.2, "The button never scaled up: \(rest) → \(widest)")
        sleep(1)
        XCTAssertEqual(button.frame.width, rest, accuracy: 1, "The button didn't settle back on its first phase")
    }

    func testShakesALabelAlongItsKeyframesOnEachTrigger() {
        app.terminate()
        app.launchArguments = ["-catalog", "sequences"]
        app.launch()
        let label = app.staticTexts["shake-label"]
        waitFor(label)
        let rest = label.frame.midX
        var left = rest
        var right = rest
        for _ in 0..<5 where left >= rest - 15 || right <= rest + 15 {
            app.buttons["shake-button"].tap()
            let (low, high) = extremes(of: label, for: 1) { $0.midX }
            left = min(left, low)
            right = max(right, high)
        }
        XCTAssertLessThan(left, rest - 15, "The label never moved left: \(rest) → \(left)")
        XCTAssertGreaterThan(right, rest + 15, "The label never moved right: \(rest) → \(right)")
        sleep(1)
        XCTAssertEqual(label.frame.midX, rest, accuracy: 1, "The label didn't come back to rest")
    }
}
