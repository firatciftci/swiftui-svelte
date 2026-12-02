import XCTest

final class AsyncImageUITests: UITestCase {
    func testShowsTheFailureContentForAnEmptyImageSource() {
        app.terminate()
        app.launchArguments = ["-catalog", "asyncimage"]
        app.launch()
        let errors = app.staticTexts["image-errors"]
        waitFor(errors)
        waitFor(app.descendants(matching: .any)["image-failure"].firstMatch)
        XCTAssertTrue(errors.waitForLabel(containing: "Errors: 1"), errors.label)
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        XCTAssertEqual(errors.label, "Errors: 1")
    }

    func testReportsALoadOnceWhenTheImageScrollsBackIntoView() {
        app.terminate()
        app.launchArguments = ["-catalog", "asyncimage"]
        app.launch()
        let loads = app.staticTexts["image-loads"]
        waitFor(loads)
        XCTAssertTrue(loads.waitForLabel(containing: "Loads: 1"), loads.label)
        let swatch = app.images["Orange swatch"]
        XCTAssertTrue(swatch.exists)
        let last = app.staticTexts["Row 40"]
        for _ in 0..<8 where !last.isHittable { app.swipeUp() }
        XCTAssertTrue(last.isHittable)
        XCTAssertFalse(swatch.exists)
        for _ in 0..<8 where !swatch.exists { app.swipeDown() }
        XCTAssertTrue(swatch.waitForExistence(timeout: 5))
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        XCTAssertEqual(loads.label, "Loads: 1")
        XCTAssertEqual(app.staticTexts["image-errors"].label, "Errors: 1")
    }
}
