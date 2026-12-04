import XCTest

final class GestureCompositionUITests: UITestCase {
    private func openGestureComposition() {
        app.terminate()
        app.launchArguments = ["-catalog", "gesture-composition"]
        app.launch()
    }

    func testNeverCountsALongPressAsATap() {
        openGestureComposition()
        let card = app.staticTexts["conflict-card"]
        let result = app.staticTexts["conflict-result"]
        waitFor(card)
        card.tap()
        XCTAssertTrue(result.waitForLabel("Taps: 1, long presses: 0"), "The tap didn't count: \(result.label).")
        sleep(1)
        XCTAssertEqual(result.label, "Taps: 1, long presses: 0", "The tap also counted as a long press.")
        card.press(forDuration: 0.4)
        XCTAssertTrue(result.waitForLabel("Taps: 1, long presses: 1"), "The long press also counted as a tap: \(result.label).")
        sleep(1)
        XCTAssertEqual(result.label, "Taps: 1, long presses: 1", "The long press also counted as a tap.")
        card.tap()
        XCTAssertTrue(result.waitForLabel("Taps: 2, long presses: 1"), "The tap after a long press didn't count: \(result.label).")
    }

    func testLetsADragWinOverTheScrollViewAroundIt() {
        openGestureComposition()
        let knob = app.descendants(matching: .any)["knob"].firstMatch
        let result = app.staticTexts["knob-result"]
        waitFor(knob)
        let center = knob.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        center.press(forDuration: 0.1, thenDragTo: center.withOffset(CGVector(dx: -150, dy: 0)))
        sleep(1)
        XCTAssertFalse(result.label.hasPrefix("Knob distance: 0,"), "The knob didn't get the drag: \(result.label).")
        XCTAssertTrue(result.label.hasSuffix("scroll distance: 0"), "The scroll view scrolled during the knob's drag: \(result.label).")
    }

    func testGivesANestedTapToTheElementWithPriority() {
        openGestureComposition()
        let inner = app.staticTexts["inner-card"]
        let result = app.staticTexts["nested-result"]
        waitFor(inner)
        inner.tap()
        XCTAssertTrue(result.waitForLabel("Outer taps: 0, inner taps: 1"), "The inner card didn't win the tap: \(result.label).")
        app.buttons["High"].tap()
        inner.tap()
        XCTAssertTrue(result.waitForLabel("Outer taps: 1, inner taps: 1"), "The outer card didn't take the tap: \(result.label).")
        app.buttons["Simultaneous"].tap()
        inner.tap()
        XCTAssertTrue(result.waitForLabel("Outer taps: 2, inner taps: 2"), "Both cards didn't get the tap: \(result.label).")
    }

    func testStartsADragOnlyAfterALongPress() {
        openGestureComposition()
        let card = app.staticTexts["lift-card"]
        let result = app.staticTexts["lift-result"]
        waitFor(card)
        let center = card.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        center.press(forDuration: 0.05, thenDragTo: center.withOffset(CGVector(dx: -60, dy: 0)))
        sleep(1)
        XCTAssertEqual(result.label, "Picked up: no, drag events: 0", "A quick drag moved the card.")
        center.press(forDuration: 1.2, thenDragTo: center.withOffset(CGVector(dx: -60, dy: 0)))
        sleep(1)
        XCTAssertTrue(result.label.hasPrefix("Picked up: no, drag events: "), "The card stayed picked up: \(result.label).")
        XCTAssertFalse(result.label.hasSuffix("drag events: 0"), "The held drag didn't move the card: \(result.label).")
        let dragged = result.label
        card.press(forDuration: 1.2)
        sleep(1)
        XCTAssertTrue(
            result.label.hasPrefix("Picked up: no, drag events: "), "Letting go without a drag left the card picked up: \(result.label).")
        XCTAssertNotEqual(result.label, dragged, "Letting go without a drag didn't end the drag.")
    }
}
