import XCTest

final class MapsUITests: UITestCase {
    func testReportsOneRegionChangePerGestureOnAMapThatFollowsIt() {
        app.terminate()
        app.launchArguments = ["-catalog", "maps"]
        app.launch()
        let changes = app.staticTexts["map-changes"]
        waitFor(changes)
        let map = app.descendants(matching: .any)["catalog-map"].firstMatch
        waitFor(map)
        sleep(3)
        let before = count(changes)
        map.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.5))
            .press(forDuration: 0.1, thenDragTo: map.coordinate(withNormalizedOffset: CGVector(dx: 0.7, dy: 0.5)))
        XCTAssertTrue(soon(timeout: 5) { self.count(changes) > before }, "Panning didn't report a region: \(changes.label)")
        sleep(4)
        XCTAssertEqual(count(changes), before + 1, "One pan reported \(count(changes) - before) region changes.")
        map.pinch(withScale: 0.5, velocity: -1)
        sleep(4)
        XCTAssertEqual(count(changes), before + 2, "One pinch reported \(count(changes) - before - 1) region changes.")
        app.buttons["Ankara"].tap()
        sleep(4)
        XCTAssertEqual(count(changes), before + 3, "Moving the map from code reported \(count(changes) - before - 2) region changes.")
    }

    private func count(_ element: XCUIElement) -> Int {
        Int(element.label.split(separator: " ").last ?? "") ?? -1
    }

    private func soon(timeout: TimeInterval, _ condition: () -> Bool) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while !condition() {
            guard Date() < deadline else { return false }
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
        }
        return true
    }
}
