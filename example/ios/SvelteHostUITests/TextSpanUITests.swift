import XCTest

final class TextSpanUITests: UITestCase {
    func testTapsASpanInsideATextAndReportsItsBounds() {
        app.terminate()
        app.launchArguments = ["-catalog", "txt"]
        app.launch()
        let text = app.staticTexts["span-text"]
        let result = app.staticTexts["span-result"]
        waitFor(text)
        reveal(text)
        XCTAssertEqual(result.label, "Nothing tapped yet")
        text.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 1)).withOffset(CGVector(dx: 8, dy: -8)).tap()
        let tapped = NSPredicate(format: "label BEGINSWITH 'Tapped'")
        XCTAssertEqual(
            XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: tapped, object: result)], timeout: 2), .timedOut,
            "A tap on plain text ran a span's ontap: \(result.label)")
        text.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 12, dy: 10)).tap()
        XCTAssertEqual(XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: tapped, object: result)], timeout: 5), .completed)
        XCTAssertTrue(result.label.hasPrefix("Tapped “This word”") && result.label.hasSuffix("on 1 line"), result.label)
        let numbers = result.label.split(whereSeparator: { !"0123456789.-".contains($0) }).compactMap { Double($0) }
        XCTAssertEqual(numbers.count, 3, result.label)
        guard numbers.count == 3 else { return }
        XCTAssertEqual(numbers[0], text.frame.minX, accuracy: 2, "The span's rect isn't in window coordinates: \(text.frame)")
        XCTAssertEqual(numbers[1], text.frame.minY, accuracy: 2, "The span's rect isn't in window coordinates: \(text.frame)")
    }
}
