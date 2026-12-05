import XCTest

final class AlignmentGuideUITests: UITestCase {
    func testLinesUpValuesAfterLabelsOfDifferentWidths() {
        launch(["-resetStorage", "-catalog", "frame-and-layout"])
        let name = app.staticTexts["guide-name"]
        let job = app.staticTexts["guide-job"]
        waitFor(name)
        XCTAssertEqual(name.frame.minX, job.frame.minX, accuracy: 0.5, "The values didn't line up: \(name.frame) and \(job.frame)")
        XCTAssertGreaterThan(name.frame.minX, app.staticTexts["Occupation"].frame.maxX, "The value overlaps the longer label.")
    }
}
