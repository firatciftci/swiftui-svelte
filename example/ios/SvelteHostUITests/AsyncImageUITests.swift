import XCTest

final class AsyncImageUITests: UITestCase {
    func testReportsOneErrorForAnEmptyImageSource() {
        app.terminate()
        app.launchArguments = ["-catalog", "img"]
        app.launch()
        let errors = app.staticTexts["image-errors"]
        waitFor(errors)
        XCTAssertTrue(errors.waitForLabel(containing: "Errors: 1"), errors.label)
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        XCTAssertEqual(errors.label, "Errors: 1")
        XCTAssertTrue(app.images["Missing"].exists)
        XCTAssertTrue(app.images["Remote logo"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.images["Photo"].exists)
    }

    func testReportsALoadOnceWhenTheImageScrollsBackIntoView() {
        app.terminate()
        app.launchArguments = ["-catalog", "img"]
        app.launch()
        let loads = app.staticTexts["image-loads"]
        waitFor(loads)
        XCTAssertTrue(loads.waitForLabel(containing: "Loads: 1"), loads.label)
        let swatch = app.images["Orange swatch"]
        XCTAssertTrue(swatch.exists)
        let last = app.staticTexts["Row 30"]
        for _ in 0..<8 where !last.isHittable { app.swipeUp() }
        XCTAssertTrue(last.isHittable)
        XCTAssertFalse(swatch.exists)
        for _ in 0..<8 where !swatch.exists { app.swipeDown() }
        XCTAssertTrue(swatch.waitForExistence(timeout: 5))
        let errors = app.staticTexts["image-errors"]
        for _ in 0..<8 where !loads.isHittable || !errors.isHittable { app.swipeDown() }
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        XCTAssertEqual(loads.label, "Loads: 1")
        XCTAssertEqual(errors.label, "Errors: 1")
    }
}
