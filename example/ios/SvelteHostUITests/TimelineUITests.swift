import XCTest

final class TimelineUITests: UITestCase {
    func testTicksTheCatalogClockEverySecondAndHoldsItWhilePaused() {
        app.terminate()
        app.launchArguments = ["-catalog", "timelineview"]
        app.launch()
        let clock = app.staticTexts["clock"]
        waitFor(clock)
        var seen: Set<String> = []
        let deadline = Date.now.addingTimeInterval(3.6)
        while Date.now < deadline {
            seen.insert(clock.label)
            RunLoop.current.run(until: .now.addingTimeInterval(0.2))
        }
        XCTAssertGreaterThanOrEqual(seen.count, 3)
        XCTAssertLessThanOrEqual(seen.count, 5)

        flip(app.switches["Pause the clock"])
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        let held = clock.label
        RunLoop.current.run(until: .now.addingTimeInterval(2.5))
        XCTAssertEqual(clock.label, held)

        flip(app.switches["Pause the clock"])
        let resumed = NSPredicate(format: "label != %@", held)
        expectation(for: resumed, evaluatedWith: clock)
        waitForExpectations(timeout: 3)
    }
}
