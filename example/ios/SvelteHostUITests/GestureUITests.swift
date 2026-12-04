import XCTest

final class GestureUITests: UITestCase {
    func testHandlesTapsPressesDragsPinchesAndRotations() {
        tab("Playground")
        let section = app.buttons["Gestures"]
        scroll(to: section, attempts: 12)
        section.tap()
        let card = app.descendants(matching: .any)["gesture-card"].firstMatch
        let caption = app.staticTexts["last-gesture"]
        scroll(to: caption)
        waitFor(card)
        XCTAssertEqual(caption.label, "Last gesture: none yet")

        func expectGesture(_ prefix: String) {
            let predicate = NSPredicate(format: "label BEGINSWITH %@", "Last gesture: \(prefix)")
            expectation(for: predicate, evaluatedWith: caption)
            waitForExpectations(timeout: 5)
        }

        card.doubleTap()
        expectGesture("double tap at ")
        card.press(forDuration: 1.2)
        expectGesture("long press")
        let center = card.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        center.press(forDuration: 0.1, thenDragTo: card.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        expectGesture("drag by ")
        card.pinch(withScale: 2, velocity: 1)
        expectGesture("pinch to ")
        card.rotate(.pi / 4, withVelocity: 1)
        expectGesture("rotation by ")
        attachScreenshot("gestures")
    }

    func testFiresPointerDownAtTouchAndCancelsWhenTheScrollWins() {
        app.terminate()
        app.launchArguments = ["-catalog", "gestures"]
        app.launch()
        let box = app.descendants(matching: .any)["touch-box"].firstMatch
        let state = app.staticTexts["touch-state"]
        scroll(to: state)
        waitFor(state)
        box.press(forDuration: 0.3)
        expectation(for: NSPredicate(format: "label == 'Touch: down, up'"), evaluatedWith: state)
        waitForExpectations(timeout: 5)
        let top = box.frame.minY
        let from = box.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: -200)))
        expectation(for: NSPredicate(format: "label == 'Touch: down, canceled by scrolling'"), evaluatedWith: state)
        waitForExpectations(timeout: 5)
        XCTAssertLessThan(box.frame.minY, top - 50, "The scroll view didn't scroll")
    }

    func testScrollsAfterRemovingAnElementThatHeldTheScroll() {
        app.terminate()
        app.launchArguments = ["-catalog", "gestures"]
        app.launch()
        let box = app.staticTexts["Touch to remove this box"]
        scrollToMiddle(box)
        waitFor(box)
        box.press(forDuration: 0.3)
        XCTAssertTrue(box.waitForNonExistence(timeout: 5), "The box wasn't removed.")
        let state = app.staticTexts["touch-state"]
        let top = state.frame.minY
        let from = state.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: 200)))
        XCTAssertGreaterThan(state.frame.minY, top + 50, "The scroll view didn't scroll after the box went away.")
    }

    func testSendsPointerEventsFromAnElementsEmptySpace() {
        app.terminate()
        app.launchArguments = ["-catalog", "gestures"]
        app.launch()
        let box = app.descendants(matching: .any)["hollow-box"].firstMatch
        let state = app.staticTexts["hollow-state"]
        scrollToMiddle(state)
        waitFor(box)
        box.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.15)).press(forDuration: 0.2)
        XCTAssertTrue(state.waitForLabel("Touches on the empty space: 1"), "A touch on the element's empty space didn't reach it.")
    }

    func testKeepsPointerEventsFromAnElementUnderAPositionedLayer() {
        app.terminate()
        app.launchArguments = ["-catalog", "gestures"]
        app.launch()
        let box = app.descendants(matching: .any)["layered-box"].firstMatch
        let cover = app.descendants(matching: .any)["layered-cover"].firstMatch
        let state = app.staticTexts["layered-state"]
        scrollToMiddle(state)
        waitFor(cover)
        box.coordinate(withNormalizedOffset: CGVector(dx: 0.15, dy: 0.5)).press(forDuration: 0.2)
        XCTAssertTrue(state.waitForLabel("Touches under the layer: 1"), "A touch on the uncovered part didn't reach the element.")
        cover.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).press(forDuration: 0.2)
        box.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)).press(forDuration: 0.2)
        XCTAssertFalse(
            state.waitForLabel(timeout: 1) { $0 != "Touches under the layer: 1" }, "A touch on the layer reached the element under it.")
        box.coordinate(withNormalizedOffset: CGVector(dx: 0.15, dy: 0.5)).press(forDuration: 0.2)
        XCTAssertTrue(state.waitForLabel("Touches under the layer: 2"), "A touch on the uncovered part didn't reach the element.")
    }

    func testKeepsPointerEventsFromAnElementUnderASheet() {
        app.terminate()
        app.launchArguments = ["-catalog", "gestures"]
        app.launch()
        let box = app.descendants(matching: .any)["touch-box"].firstMatch
        let state = app.staticTexts["touch-state"]
        let cover = app.buttons["Cover the touch box"]
        scroll(to: cover)
        waitFor(state)
        let center = CGVector(dx: box.frame.midX, dy: box.frame.midY)
        cover.tap()
        let close = app.buttons["Close"]
        waitFor(close)
        app.coordinate(withNormalizedOffset: .zero).withOffset(center).press(forDuration: 0.3)
        if close.waitForExistence(timeout: 1) { close.tap() }
        XCTAssertTrue(state.waitForExistence(timeout: 5))
        XCTAssertEqual(state.label, "Touch: none yet", "A touch on the sheet reached the element under it.")
    }
}
