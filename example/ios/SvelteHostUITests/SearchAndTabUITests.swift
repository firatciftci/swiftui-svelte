import XCTest

final class SearchAndTabUITests: UITestCase {
    func testWaitsForTypingToStopBeforeSearching() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-search"]
        app.launch()
        let count = app.staticTexts["search-count"]
        waitFor(count)
        XCTAssertEqual(count.label, "Searches: 0")
        let search = app.searchFields["Fruits"]
        if !search.waitForHittable(timeout: 2) { count.swipeDown() }
        XCTAssertTrue(search.waitForHittable())
        search.tap()
        search.typeText("ap")
        XCTAssertEqual(count.label, "Searches: 0")
        XCTAssertTrue(app.staticTexts["Searches: 1"].appears())
        XCTAssertTrue(app.staticTexts["Apple"].exists)
        XCTAssertFalse(app.staticTexts["Banana"].exists)
        XCTAssertFalse(app.staticTexts["Searches: 2"].appears(timeout: 2))
    }

    func testKeepsTheSelectedTabWhenATabIsInsertedBeforeIt() {
        app.terminate()
        app.launchArguments = ["-catalog", "sn-tab"]
        app.launch()
        let archive = app.tabBars.buttons["Archive"].exists ? app.tabBars.buttons["Archive"] : app.buttons["Archive"].firstMatch
        waitFor(archive)
        archive.tap()
        let add = app.buttons["Add a Drafts tab"]
        waitFor(add)
        add.tap()
        XCTAssertTrue(add.disappears())
        XCTAssertTrue(app.staticTexts["Nothing archived"].exists)
        XCTAssertFalse(app.buttons["Mark all as read"].exists)
        XCTAssertTrue(app.buttons["Drafts"].firstMatch.exists)
    }
}
