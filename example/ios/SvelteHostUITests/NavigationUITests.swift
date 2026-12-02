import XCTest

final class NavigationUITests: UITestCase {
    func testOpensDeepLinksAndNoticesReturns() throws {
        tab("Playground")
        waitFor(app.staticTexts["Counter"])
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(app.wait(for: .runningBackground, timeout: 5))
        app.activate()
        waitFor(app.staticTexts["Welcome back. You've come back once."])

        app.open(try XCTUnwrap(URL(string: "sveltehost://todos/2")))
        waitFor(app.navigationBars["Render Svelte with SwiftUI"])
        XCTAssertTrue(app.tabBars.buttons["To-dos"].isSelected)
        app.navigationBars.buttons.firstMatch.tap()
        waitFor(app.switches["Render Svelte with SwiftUI"])

        app.terminate()
        app.open(try XCTUnwrap(URL(string: "sveltehost://todos/2")))
        waitFor(app.navigationBars["Render Svelte with SwiftUI"])
    }

    func testNavigatesWithToolbarsAndPages() {
        XCTAssertEqual(app.tabBars.buttons["To-dos"].value as? String, "1 item")
        tab("Playground")
        let section = app.buttons["Navigation"]
        scroll(to: section)
        section.tap()
        let open = app.buttons["Open a screen with toolbars"]
        let carousel = app.collectionViews["carousel"]
        scroll(to: carousel, attempts: 3)
        waitFor(carousel.staticTexts["First"])
        carousel.swipeLeft()
        XCTAssertTrue(app.pageIndicators["carousel"].appears(timeout: 5))
        XCTAssertTrue(carousel.staticTexts["Second"].appears(timeout: 5))
        XCTAssertEqual(app.pageIndicators["carousel"].value as? String, "page 2 of 3")
        attachScreenshot("page carousel")
        carousel.swipeLeft()
        XCTAssertTrue(carousel.staticTexts["Third"].appears(timeout: 5))
        carousel.swipeRight()
        carousel.swipeRight()
        XCTAssertTrue(carousel.staticTexts["First"].appears(timeout: 5))

        open.tap()
        let page = app.staticTexts["page"]
        waitFor(page)
        XCTAssertTrue(app.navigationBars["Toolbars"].staticTexts["Items in every placement"].exists)
        XCTAssertFalse(app.tabBars.buttons["Playground"].isHittable, "the tab bar covers the bottom toolbar")
        app.buttons["Next page"].tap()
        app.buttons["Next page"].tap()
        app.buttons["Next page"].tap()
        XCTAssertEqual(page.label, "Page 3 of 3")
        app.buttons["Previous page"].tap()
        XCTAssertEqual(page.label, "Page 2 of 3")

        let action = app.staticTexts["bar-action"]
        app.buttons["toolbar-menu"].tap()
        app.buttons["Rename"].tap()
        XCTAssertEqual(action.label, "Last action: Rename")
        app.buttons.matching(NSPredicate(format: "identifier ENDSWITH %@", "OverflowBarButtonItem")).firstMatch.tap()
        app.buttons["Pin"].tap()
        XCTAssertEqual(action.label, "Last action: Pin")
        XCTAssertTrue(app.buttons["Pin"].disappears(timeout: 5))
        attachScreenshot("toolbars")

        flip(app.switches["Hide the navigation bar"])
        XCTAssertTrue(app.navigationBars["Toolbars"].disappears(timeout: 5))
        attachScreenshot("hidden navigation bar")
        flip(app.switches["Hide the navigation bar"])
        waitFor(app.navigationBars["Toolbars"])
        flip(app.switches["Hide the back button"])
        XCTAssertTrue(app.navigationBars["Toolbars"].buttons["BackButton"].disappears(timeout: 5))
        flip(app.switches["Color the navigation bar"])
        attachScreenshot("colored navigation bar without a back button")
        flip(app.switches["Hide the back button"])
        waitFor(app.navigationBars["Toolbars"].buttons["BackButton"])
        flip(app.switches["Hide the tab bar"])
        XCTAssertTrue(app.tabBars.buttons["Playground"].waitForHittable())

        app.navigationBars["Toolbars"].buttons["BackButton"].tap()
        waitFor(open)
        XCTAssertFalse(app.navigationBars["Toolbars"].exists)
    }

    func testSearchesWithTokensAndSuggestions() {
        tab("Playground")
        let section = app.buttons["Navigation"]
        scroll(to: section)
        section.tap()
        let open = app.buttons["Open a search screen"]
        scroll(to: open)
        open.tap()
        let state = app.staticTexts["search-state"]
        waitFor(state)
        XCTAssertEqual(state.label, "Not searching · No search yet")
        let search = app.searchFields["Fruits and vegetables"]
        search.tap()
        XCTAssertTrue(state.label.hasPrefix("Searching"), state.label)
        attachScreenshot("suggested tokens")
        app.buttons["Vegetable"].firstMatch.tap()
        waitFor(app.staticTexts["Carrot"])
        XCTAssertEqual(state.label, "Searching · Last search: Vegetable", "picking a suggestion submits the search")
        XCTAssertFalse(app.staticTexts["Apple"].exists)
        search.typeText("le")
        attachScreenshot("completions")
        app.buttons["Lettuce"].firstMatch.tap()
        XCTAssertTrue((search.value as? String)?.hasSuffix("Lettuce") == true, "\(search.value ?? "")")
        search.typeText("\n")
        XCTAssertEqual(state.label, "Searching · Last search: Vegetable Lettuce")
        attachScreenshot("submitted search")
        search.buttons["Clear text"].tap()
        waitFor(app.buttons["Vegetable"])
        XCTAssertTrue(app.buttons["Fruit"].exists, "clearing the field removes the token too")
        cancelSearch()
        waitFor(app.staticTexts["Apple"])
        XCTAssertTrue(state.waitForLabel("Not searching · Last search: Vegetable Lettuce"), state.label)
    }

    func testShowsTabSectionsInTheSidebar() throws {
        try XCTSkipUnless(UIDevice.current.userInterfaceIdiom == .pad, "the sidebar only shows on iPad")
        let tabBar = app.otherElements.containing(.button, identifier: "ToggleSideBar").firstMatch
        waitFor(tabBar.buttons["Examples"])
        attachScreenshot("tab bar with a section")
        app.buttons["ToggleSideBar"].firstMatch.tap()
        let playground = app.cells.containing(.staticText, identifier: "Playground").firstMatch
        waitFor(playground)
        XCTAssertTrue(app.staticTexts["Examples"].exists)
        attachScreenshot("sidebar")
        playground.tap()
        waitFor(app.navigationBars["Playground"])
        XCTAssertTrue(tabBar.buttons["Examples"].firstMatch.isSelected)
    }

    func testBrowsesASplitView() {
        let isPad = UIDevice.current.userInterfaceIdiom == .pad
        tab("Playground")
        let section = app.buttons["Navigation"]
        scroll(to: section)
        section.tap()
        let open = app.buttons["Open a split view"]
        scroll(to: open, attempts: 3)
        open.tap()

        let showSidebar = app.buttons["Show Sidebar"]
        if isPad {
            waitFor(app.staticTexts["No mailbox selected"])
            XCTAssertEqual(app.staticTexts["split-state"].label, "doubleColumn sidebar")
            attachScreenshot("split view")
            showSidebar.tap()
        }
        waitFor(app.navigationBars["Mailboxes"])
        attachScreenshot("split view sidebar")
        app.buttons["Inbox"].tap()
        waitFor(app.navigationBars["Inbox"])
        if isPad {
            app.staticTexts["No message selected"].tap()
            XCTAssertTrue(app.navigationBars["Mailboxes"].disappears(timeout: 5))
        }
        app.buttons["Lunch on Friday?"].tap()
        let body = app.staticTexts["message-body"]
        waitFor(body)
        XCTAssertEqual(body.label, "There's a new place by the park. Want to try it at noon?")
        attachScreenshot("split view message")

        if isPad {
            XCTAssertTrue(app.navigationBars["Inbox"].exists, "the message hid its mailbox")
            if !app.buttons["Archive"].isHittable { showSidebar.tap() }
        } else {
            app.navigationBars["Lunch on Friday?"].buttons["BackButton"].tap()
            waitFor(app.buttons["Your order has shipped"])
            app.navigationBars["Inbox"].buttons["BackButton"].tap()
            waitFor(app.buttons["Archive"])
        }
        app.buttons["Archive"].tap()
        waitFor(app.buttons["Trip photos"])
        if isPad {
            if !app.buttons["Done"].isHittable { showSidebar.tap() }
        } else {
            app.navigationBars["Archive"].buttons["BackButton"].tap()
            waitFor(app.navigationBars["Mailboxes"])
        }
        app.buttons["Done"].tap()
        XCTAssertTrue(app.navigationBars["Mailboxes"].disappears(timeout: 5))
        waitFor(open)
    }
}
