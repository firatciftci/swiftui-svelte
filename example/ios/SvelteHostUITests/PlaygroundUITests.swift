import XCTest

final class PlaygroundUITests: UITestCase {
    func testCountsGreetsAndPresentsASheet() {
        tab("Playground")
        waitFor(app.staticTexts["0"])
        app.buttons["Increase"].tap()
        app.buttons["Increase"].tap()
        app.buttons["Decrease"].tap()
        waitFor(app.staticTexts["1"])
        XCTAssertEqual(app.progressIndicators.firstMatch.value as? String, "10%")
        attachScreenshot("playground")

        let name = app.textFields["Your name"]
        name.tap()
        name.typeText("Ada")
        waitFor(app.staticTexts["Hello, Ada!"])
        waitFor(app.staticTexts.matching(NSPredicate(format: "label MATCHES 'Keyboard: [1-9][0-9]* pt'")).firstMatch)
        name.typeText(" Lovelace, Countess")
        waitFor(app.staticTexts["Hello, Ada Lovelace!"])
        XCTAssertEqual(name.value as? String, "Ada Lovelace")
        app.buttons["Done editing"].tap()
        XCTAssertTrue(app.buttons["Done editing"].disappears(timeout: 5))
        XCTAssertTrue(app.keyboards.firstMatch.disappears(timeout: 5))

        XCTAssertTrue(app.images["Verified"].exists)
        app.buttons["Show a sheet"].tap()
        waitFor(app.staticTexts["Hello from a sheet"])
        XCTAssertTrue(app.staticTexts["The counter is at 1."].exists)
        XCTAssertTrue(app.staticTexts["Rendered by Svelte as native SwiftUI."].exists)
        app.buttons["Celebrate"].tap()
        waitFor(app.images["Party popper"])
        app.buttons["Calm down"].tap()
        XCTAssertTrue(app.images["Party popper"].disappears(timeout: 5))
        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["Hello from a sheet"].disappears(timeout: 5))
    }

    func testExpandsLayouts() {
        tab("Playground")
        app.swipeUp()
        let layouts = app.buttons["Layouts"]
        waitFor(layouts)
        XCTAssertFalse(app.staticTexts["lazyvstack"].exists)
        layouts.tap()
        waitFor(app.staticTexts["lazyvstack"])
        for number in 1...10 { XCTAssertTrue(app.staticTexts["\(number)"].exists, "swatch \(number)") }
        let eager = app.staticTexts["vstack"].frame
        let lazy = app.staticTexts["lazyvstack"].frame
        XCTAssertEqual(eager.midY, lazy.midY, accuracy: 1)
        XCTAssertLessThan(eager.maxX, lazy.minX)

        let ratio = app.staticTexts["ratio"]
        scroll(to: ratio)
        let scaled = app.staticTexts["Scaled"].frame
        XCTAssertLessThan(app.staticTexts["Raised"].frame.midY, scaled.midY - 3)
        let size = ratio.label.split(separator: " ").compactMap { Double($0) }
        XCTAssertEqual(size.count, 2, ratio.label)
        if size.count == 2 {
            XCTAssertEqual(size[0] / size[1], 4, accuracy: 0.1)
            XCTAssertGreaterThan(size[0], scaled.width * 3)
        }

        let caption = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Scrolled'")).firstMatch
        scroll(to: caption)
        XCTAssertTrue(caption.label.hasPrefix("Scrolled 0 pt across a "))
        XCTAssertFalse(caption.label.hasSuffix(" 0 pt carousel"))
        app.staticTexts["Card 2"].swipeLeft()
        let scrolled = NSPredicate(format: "NOT (label BEGINSWITH 'Scrolled 0 pt')")
        expectation(for: scrolled, evaluatedWith: caption)
        waitForExpectations(timeout: 5)

        let groupBox = app.staticTexts["Content inside a GroupBox."]
        scroll(to: groupBox)
        let long = app.staticTexts["This whole sentence shows when it fits on one line."]
        let short = app.staticTexts["A shorter fallback"]
        XCTAssertNotEqual(long.exists, short.exists)
        attachScreenshot("layouts")
    }

    func testShowsImagesSymbolsAndLinks() {
        tab("Playground")
        app.swipeUp()
        let content = app.buttons["Content"]
        waitFor(content)
        content.tap()
        waitFor(app.images["Svelte Native logo"])
        app.swipeUp()
        XCTAssertTrue(app.images["Wi-Fi at half strength"].exists)
        XCTAssertTrue(app.images["Bell"].exists)
        app.buttons["Ring the bell"].tap()
        XCTAssertTrue(app.staticTexts["Inbox"].exists)
        XCTAssertTrue(app.links["Svelte docs"].exists)
        XCTAssertTrue(app.buttons["Share this project"].exists)
        app.swipeUp()
        attachScreenshot("content")
        let caption = app.staticTexts["The image didn't load, so its failure view is showing."]
        XCTAssertTrue(caption.appears(timeout: 15), "the failure caption never appeared")
        XCTAssertTrue(app.images["Image failed to load"].exists)
    }

    func testEditsInputs() {
        tab("Playground")
        let inputs = app.buttons["Inputs"]
        for _ in 0..<6 where !inputs.isHittable { app.swipeUp() }
        inputs.tap()
        let repeatButton = app.buttons["Hold to repeat"]
        for _ in 0..<6 where !repeatButton.isHittable { app.swipeUp() }
        XCTAssertTrue(app.buttons["Glass"].exists)
        XCTAssertTrue(app.buttons["Prominent glass"].exists)
        repeatButton.press(forDuration: 2)
        attachScreenshot("buttons")
        let repeats = app.staticTexts["repeats"].label
        let count = Int(repeats.split(separator: " ")[1]) ?? 0
        XCTAssertGreaterThan(count, 2, repeats)
        let favorite = app.switches["favorite"]
        XCTAssertEqual(favorite.value as? String, "0")
        favorite.staticTexts["Favorite"].tap()
        XCTAssertEqual(favorite.value as? String, "1")
        XCTAssertTrue(app.images["star.fill"].exists)
        let email = app.textFields["email"]
        email.tap()
        email.typeText("ada@example.com\n")
        XCTAssertEqual(email.value as? String, "ada@example.com")
        let password = app.secureTextFields["password"]
        password.tap()
        password.typeText("hunter2\n")
        XCTAssertNotEqual(password.value as? String, "hunter2")
        XCTAssertEqual((password.value as? String)?.count, 7)
        let price = app.textFields["price"]
        price.tap()
        price.typeText("12.5\n")
        XCTAssertTrue(app.staticTexts["Price: 12.5"].appears(timeout: 3))
        for _ in 0..<3 where !app.textViews["journal"].isHittable { app.swipeUp() }
        let journal = app.textViews["journal"]
        journal.tap()
        journal.typeText("Hello")
        XCTAssertTrue(app.staticTexts["5 characters"].appears(timeout: 3))
        attachScreenshot("inputs")
    }

    func testPicksAndOpensMenus() {
        tab("Playground")
        let section = app.buttons["Pickers and menus"]
        scroll(to: section)
        section.tap()
        let toppings = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Toppings'")).firstMatch
        scroll(to: toppings, attempts: 3)
        toppings.tap()
        let olives = app.buttons["Olives"]
        waitFor(olives)
        XCTAssertTrue(app.buttons["Cheese"].isSelected)
        XCTAssertFalse(olives.isSelected)
        olives.tap()
        XCTAssertTrue(olives.isSelected)
        attachScreenshot("multiple selection")
        app.navigationBars.buttons.firstMatch.tap()
        waitFor(app.staticTexts["Cheese and Olives"])

        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sides'")).firstMatch.tap()
        waitFor(app.buttons["Salad"])
        app.buttons["Salad"].tap()
        app.buttons["Soup"].tap()
        attachScreenshot("menu selection")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.15)).tap()
        waitFor(app.staticTexts["Salad and Soup"])

        let actions = app.buttons["actions-menu"]
        scroll(to: actions, attempts: 3)
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS '1.0.0'")).firstMatch.exists)
        actions.tap()
        waitFor(app.buttons["Copy"])
        attachScreenshot("menu")
        app.buttons["Copy"].tap()
        waitFor(app.staticTexts["Last action: Copy"])
        actions.tap()
        app.buttons["Share"].tap()
        waitFor(app.buttons["Mail"])
        app.buttons["Mail"].tap()
        waitFor(app.staticTexts["Last action: Mail"])

        let add = app.buttons["Add"]
        add.tap()
        waitFor(app.staticTexts["Last action: Add"])
        add.press(forDuration: 1)
        waitFor(app.buttons["Photo"])
        app.buttons["Photo"].tap()
        waitFor(app.staticTexts["Last action: Photo"])

        let day = app.buttons.matching(NSPredicate(format: "label CONTAINS ' 15'")).firstMatch
        scroll(to: day, attempts: 4)
        day.tap()
        XCTAssertTrue(day.isSelected)
        let browse = app.buttons["Browse items"]
        scroll(to: browse, attempts: 4)
        XCTAssertEqual(app.staticTexts["delivery-days"].label, "1 day picked")
        XCTAssertTrue(app.staticTexts["No favorites"].exists)
        attachScreenshot("pickers and menus")
    }

    func testShowsEveryPresentation() {
        tab("Playground")
        let section = app.buttons["Presentations"]
        scroll(to: section)
        section.tap()
        let coverButton = app.buttons["Show a full-screen cover"]
        scroll(to: app.buttons["Show a short sheet"], attempts: 3)

        coverButton.tap()
        let coverTitle = app.staticTexts["A full-screen cover"]
        waitFor(coverTitle)
        coverTitle.swipeDown()
        XCTAssertTrue(coverTitle.exists, "a swipe closed the full-screen cover")
        attachScreenshot("full-screen cover")
        app.buttons["Close"].tap()
        XCTAssertTrue(coverTitle.disappears(timeout: 5))

        app.buttons["Show a popover"].tap()
        let popoverText = app.staticTexts["Popovers point at the button that opened them."]
        waitFor(popoverText)
        attachScreenshot("popover")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.12)).tap()
        XCTAssertTrue(popoverText.disappears(timeout: 5))
        app.buttons["Show a popover"].tap()
        waitFor(popoverText)
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.12)).tap()
        XCTAssertTrue(popoverText.disappears(timeout: 5))

        app.buttons["Show the inspector"].tap()
        let inspectorText = app.staticTexts["On iPad, this opens as a column beside the content."]
        waitFor(inspectorText)
        attachScreenshot("inspector")
        if UIDevice.current.userInterfaceIdiom == .pad {
            app.buttons["Hide the inspector"].tap()
        } else {
            dismissSheet()
        }
        XCTAssertTrue(inspectorText.disappears(timeout: 5))

        app.buttons["Delete all photos"].tap()
        let delete = app.buttons["Delete"]
        waitFor(delete)
        attachScreenshot("confirmation dialog")
        delete.tap()
        waitFor(app.staticTexts["Photos deleted"])

        app.buttons["Show a short sheet"].tap()
        let sheetText = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Drag the handle'")).firstMatch
        waitFor(sheetText)
        XCTAssertTrue(sheetText.label.hasSuffix("You can still use the list behind it."), sheetText.label)
        attachScreenshot("short sheet")
        XCTAssertTrue(app.buttons["Show a full-screen cover"].isHittable, "the list behind the short sheet isn't usable")
        dismissSheet(from: sheetText)
        XCTAssertTrue(sheetText.disappears(timeout: 5))
    }
}
