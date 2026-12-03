import XCTest

final class ListDetailsUITests: UITestCase {
    func testSwipesFromBothEdgesAndRevealsWithoutAFullSwipe() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-swipe-actions"]
        app.launch()
        let row = app.staticTexts["Lunch?"]
        waitFor(row)
        row.swipeRight()
        let flag = app.buttons["Flag"]
        XCTAssertTrue(flag.appears(), app.debugDescription)
        flag.tap()
        XCTAssertTrue(app.images["Flagged"].appears())
        row.swipeLeft(velocity: .fast)
        let delete = app.buttons["Delete"]
        XCTAssertTrue(delete.appears(), app.debugDescription)
        XCTAssertTrue(row.exists)
        delete.tap()
        XCTAssertTrue(row.disappears())
        XCTAssertTrue(app.staticTexts["Invoice"].exists)
    }

    func testSkipsARowThatCantBeSelected() {
        app.terminate()
        app.launchArguments = ["-catalog", "list-rows"]
        app.launch()
        let selected = app.staticTexts["selected"]
        waitFor(selected)
        app.staticTexts["Second"].tap()
        XCTAssertTrue(selected.waitForLabel("Selected: Second"), selected.label)
        app.staticTexts["Pinned"].tap()
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        XCTAssertEqual(selected.label, "Selected: Second")
    }

    func testAddsFromSectionActions() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-section-actions"]
        app.launch()
        let add = app.buttons["Add a vegetable"]
        waitFor(add)
        add.tap()
        XCTAssertTrue(app.staticTexts["Vegetable 2"].appears())
    }

    func testRunsATabSectionActionFromTheSidebar() throws {
        try XCTSkipUnless(UIDevice.current.userInterfaceIdiom == .pad, "the sidebar only shows on iPad")
        app.terminate()
        app.launchArguments = ["-catalog", "sn-tab-group"]
        app.launch()
        let added = app.staticTexts["collections-added"]
        waitFor(added)
        let action = app.cells["New collection"].firstMatch
        XCTAssertTrue(action.appears(), app.debugDescription)
        action.tap()
        XCTAssertTrue(added.waitForLabel("Added: 1"), added.label)
    }
}
