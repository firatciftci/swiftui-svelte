import XCTest

final class ScrollIntoViewUITests: UITestCase {
    func testScrollsAListToARowAddedInTheSameUpdate() {
        addRows(in: "List", with: "Add 20 rows and scroll")
    }

    func testScrollsAListToARowAddedAFrameEarlier() {
        addRows(in: "List", with: "Add 20 rows and scroll a frame later")
    }

    func testScrollsALazyDivToARowAddedInTheSameUpdate() {
        addRows(in: "Scrolling div", with: "Add 20 rows and scroll")
    }

    func testScrollsALazyDivToARowAddedAFrameEarlier() {
        addRows(in: "Scrolling div", with: "Add 20 rows and scroll a frame later")
    }

    private func addRows(in kind: String, with title: String) {
        app.terminate()
        app.launchArguments = ["-catalog", "scroll-into-view"]
        app.launch()
        waitFor(app.staticTexts["Row 1"])
        app.buttons[kind].tap()
        waitFor(app.staticTexts["Row 1"])
        let target = app.staticTexts["scroll-target"]
        for round in 1...10 {
            let last = 30 + 20 * round
            app.buttons[title].tap()
            XCTAssertTrue(target.waitForLabel("Scrolled to row \(last)"), "The page reported \(target.label).")
            guard app.staticTexts["Row \(last)"].waitForHittable() else {
                XCTFail("\(kind): scrollIntoView didn't reach Row \(last), which the same tap added, in round \(round).")
                return
            }
        }
    }
}
