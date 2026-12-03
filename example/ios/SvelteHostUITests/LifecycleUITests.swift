import XCTest

final class LifecycleUITests: UITestCase {
    func testRunsATaskWhileTheElementIsVisible() {
        tab("Playground")
        let section = app.buttons["Lifecycle"]
        scroll(to: section, attempts: 12)
        section.tap()
        let toggle = app.switches["Show the ticker"]
        scroll(to: toggle)
        flip(toggle)
        let ticker = app.staticTexts["ticker"]
        waitFor(ticker)
        let ticking = NSPredicate(format: "label MATCHES 'Ticked ([2-9]|[1-9][0-9]+) times in run 1'")
        expectation(for: ticking, evaluatedWith: ticker)
        waitForExpectations(timeout: 5)

        flip(toggle)
        let status = app.staticTexts["ticker-status"]
        let stopped = NSPredicate(format: "label BEGINSWITH 'Run 1 stopped after'")
        expectation(for: stopped, evaluatedWith: status)
        waitForExpectations(timeout: 5)
        XCTAssertFalse(ticker.exists)

        flip(toggle)
        waitFor(ticker)
        expectation(for: NSPredicate(format: "label ENDSWITH 'in run 2'"), evaluatedWith: ticker)
        waitForExpectations(timeout: 5)
    }

    func testCountsTheRowsOnScreenWithAnIntersectionObserver() {
        app.terminate()
        app.launchArguments = ["-catalog", "lifecycle"]
        app.launch()
        let count = app.staticTexts["rows-on-screen"]
        waitFor(count)
        expectation(for: NSPredicate(format: "label MATCHES '[1-9] rows on screen'"), evaluatedWith: count)
        waitForExpectations(timeout: 5)
    }
}
