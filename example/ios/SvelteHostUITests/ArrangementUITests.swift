import XCTest

final class ArrangementUITests: UITestCase {
    func testArrangesTwoPartsForTheSpaceItGets() {
        app.terminate()
        app.launchArguments = ["-catalog", "arrangementview"]
        app.launch()
        let primary = app.staticTexts["arrangement-primary"]
        let secondary = app.staticTexts["arrangement-secondary"]
        let primaryPlacement = app.staticTexts["primary-placement"]
        let secondaryPlacement = app.staticTexts["secondary-placement"]
        XCTAssertTrue(primary.waitForExistence(timeout: 10))

        XCTAssertTrue(
            primaryPlacement.waitForLabel { ["Primary: vertical, layer 0", "Primary: horizontal, layer 0"].contains($0) },
            primaryPlacement.label)
        let splitLabel = primaryPlacement.label
        XCTAssertEqual(primaryPlacement.label.dropFirst("Primary: ".count), secondaryPlacement.label.dropFirst("Secondary: ".count))
        let isVertical = splitLabel.contains("vertical")
        let first = primary.frame
        let second = secondary.frame
        let share =
            isVertical ? first.height / (first.height + second.height) : first.width / (first.width + second.width)
        if isVertical {
            XCTAssertLessThanOrEqual(first.maxY, second.minY + 1)
            XCTAssertEqual(first.width, second.width, accuracy: 1)
        } else {
            XCTAssertLessThanOrEqual(first.maxX, second.minX + 1)
            XCTAssertEqual(first.height, second.height, accuracy: 1)
        }
        if #available(iOS 27.2, *) {
            XCTAssertEqual(share, 0.6, accuracy: 0.02)
        }

        app.buttons["Switch variant"].tap()
        XCTAssertTrue(app.staticTexts["overlay"].waitForExistence(timeout: 5))
        XCTAssertTrue(primaryPlacement.waitForLabel("Primary: not split, layer 1"), primaryPlacement.label)
        XCTAssertEqual(secondaryPlacement.label, "Secondary: not split, layer 0")
        XCTAssertEqual(primary.frame, secondary.frame)
        XCTAssertTrue(primary.isHittable)

        app.buttons["Switch variant"].tap()
        XCTAssertTrue(primaryPlacement.waitForLabel(splitLabel), primaryPlacement.label)
        XCTAssertEqual(primary.frame, first)
    }
}
