import XCTest

final class TodoUITests: UITestCase {
    func testAddsTogglesAndDeletesATodo() {
        let field = app.textFields["new-todo"]
        waitFor(field)
        field.tap()
        field.typeText("Buy milk")
        app.buttons["Add"].tap()
        let row = app.switches["Buy milk"]
        waitFor(row)
        XCTAssertEqual(field.value as? String, "New to-do")

        XCTAssertEqual(row.value as? String, "0")
        flip(row)
        XCTAssertEqual(row.value as? String, "1")

        row.swipeLeft()
        app.buttons["Delete"].tap()
        XCTAssertTrue(row.disappears(timeout: 5))
    }

    func testKeepsTheKeyboardUpAndScrollsToNewTodos() {
        let field = app.textFields["new-todo"]
        waitFor(field)
        field.tap()
        let cleared = NSPredicate(format: "value == 'New to-do'")
        for index in 1...10 {
            field.typeText("Errand \(index)\n")
            let submitted = XCTNSPredicateExpectation(predicate: cleared, object: field)
            XCTAssertEqual(
                XCTWaiter.wait(for: [submitted], timeout: 5), .completed,
                "Errand \(index) wasn't added; the field shows \(String(describing: field.value))")
        }
        waitFor(app.switches["Errand 1"])
        XCTAssertEqual(field.value(forKey: "hasKeyboardFocus") as? Bool, true)

        field.typeText("Errand 11")
        app.buttons["Add"].tap()
        XCTAssertTrue(app.keyboards.firstMatch.disappears(timeout: 5))
        let last = app.switches["Errand 11"]
        waitFor(last)
        let deadline = Date().addingTimeInterval(5)
        while !last.isHittable, Date() < deadline { RunLoop.current.run(until: Date().addingTimeInterval(0.2)) }
        XCTAssertTrue(last.isHittable)
    }

    func testNavigatesToADetailScreenAndBack() {
        waitFor(app.switches["Render Svelte with SwiftUI"])
        app.buttons.matching(identifier: "Details").element(boundBy: 1).tap()
        waitFor(app.navigationBars["Render Svelte with SwiftUI"])
        let title = app.textFields["Title"]
        title.tap()
        title.typeText("!")
        app.navigationBars.buttons.firstMatch.tap()
        waitFor(app.switches["Render Svelte with SwiftUI!"])
    }

    func testClearsFinishedTodosAfterConfirming() {
        waitFor(app.switches["Read the custom renderer docs"])
        app.buttons["Clear done"].tap()
        let alert = app.alerts["Clear finished to-dos?"]
        waitFor(alert)
        XCTAssertTrue(alert.staticTexts["1 to-do will be removed."].exists)
        alert.buttons["Clear"].tap()
        XCTAssertTrue(app.switches["Read the custom renderer docs"].disappears(timeout: 5))
        XCTAssertFalse(app.buttons["Clear done"].exists)
    }

    func testSearchesTodosWithScopes() {
        let search = app.searchFields["Search to-dos"]
        waitFor(search)
        search.tap()
        search.typeText("svelte")
        let open = app.switches["Render Svelte with SwiftUI"]
        let done = app.switches["Read the custom renderer docs"]
        waitFor(open)
        XCTAssertTrue(done.disappears(timeout: 5))
        attachScreenshot("search with scopes")
        search.buttons["Clear text"].tap()
        waitFor(done)
        app.buttons["Done"].firstMatch.tap()
        XCTAssertTrue(open.disappears(timeout: 5))
        XCTAssertTrue(done.exists)
        search.typeText("zzz")
        waitFor(app.staticTexts["No Results for “zzz”"])
        attachScreenshot("no results")
        cancelSearch()
        waitFor(open)
        XCTAssertTrue(done.exists)
    }
}
