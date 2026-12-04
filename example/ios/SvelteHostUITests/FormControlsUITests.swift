import XCTest

final class FormControlsUITests: UITestCase {
    private func openPage(_ page: String) {
        app.terminate()
        app.launchArguments = ["-resetStorage", "-catalog", page]
        app.launch()
    }

    func testFocusesTheRequiredFieldThenSubmitsAndResetsTheForm() {
        openPage("form")
        let name = app.textFields["Name"]
        waitFor(name)
        app.buttons["Submit"].tap()
        XCTAssertTrue(name.waitForFocus(), "Submit didn't focus the empty required field.")
        XCTAssertTrue(app.staticTexts["Submitted:"].exists)
        name.typeText("Ada")
        flip(app.switches["Notify me"])
        name.tap()
        name.typeText("\n")
        let submitted = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Submitted: {'")).firstMatch
        waitFor(submitted)
        XCTAssertTrue(submitted.label.contains(#""name":"Ada""#), submitted.label)
        XCTAssertTrue(submitted.label.contains(#""notify":"on""#), submitted.label)
        app.buttons["Reset"].tap()
        waitFor(app.staticTexts["Resets: 1"])
        XCTAssertTrue(name.waitForValue("Name"), "\(name.value ?? "nil")")
    }

    func testTapsAFormRowButtonAwayFromItsLabel() {
        openPage("form")
        let tap = app.buttons["Tap"]
        waitFor(tap)
        scrollToMiddle(tap)
        tap.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        waitFor(app.staticTexts["Taps: 1"])
        XCTAssertEqual(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Taps:'")).count, 1)
    }

    func testRunsOnlyTheTappedButtonWhenARowHoldsSeveral() {
        openPage("form")
        let right = app.buttons["Right"]
        waitFor(right)
        scrollToMiddle(right)
        right.tap()
        waitFor(app.staticTexts["Pair: B"])
    }

    func testKeepsFocusWhenASectionFooterAppearsWhileTyping() {
        openPage("sn-section")
        let note = app.textFields["Note"]
        waitFor(note)
        note.tap()
        XCTAssertTrue(note.waitForFocus(), "Tapping the field didn't focus it.")
        note.typeText("Hello")
        waitFor(app.staticTexts["5 characters"])
        XCTAssertTrue(note.waitForFocus(), "The field lost focus when the footer appeared.")
        XCTAssertTrue(note.waitForValue("Hello"), "\(note.value ?? "nil")")
    }

    func testDisablesTheControlsInADisabledFieldset() {
        openPage("fieldset")
        let city = app.textFields["City"]
        waitFor(city)
        XCTAssertTrue(city.isEnabled)
        flip(app.switches["Lock the address"])
        let deadline = Date.now.addingTimeInterval(5)
        while city.isEnabled, Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        XCTAssertFalse(city.isEnabled)
    }

    func testFocusesTheTextFieldThatALabelWraps() {
        openPage("label")
        let nickname = app.textFields["Your nickname"]
        waitFor(nickname)
        XCTAssertFalse(nickname.hasKeyboardFocus)
        let label = app.descendants(matching: .any).matching(
            NSPredicate(format: "label == 'Nickname' AND elementType != %d", XCUIElement.ElementType.textField.rawValue)
        ).firstMatch
        label.tap()
        XCTAssertTrue(nickname.waitForFocus(), "Tapping the label didn't focus its field.")
        XCTAssertTrue(app.staticTexts["1.2"].exists)
    }

    func testPicksOptionsAndSkipsDisabledOnes() {
        openPage("select")
        let summary = app.staticTexts["apple, m, name"]
        waitFor(summary)
        app.buttons["Date"].tap()
        waitFor(app.staticTexts["apple, m, date"])
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Apple'")).firstMatch.tap()
        let plum = app.buttons["Plum (out of season)"]
        waitFor(plum)
        plum.tap()
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        XCTAssertTrue(app.staticTexts["apple, m, date"].exists, "Picking a disabled option changed the value.")
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Apple'")).firstMatch.tap()
        app.buttons["Pear"].tap()
        waitFor(app.staticTexts["pear, m, date"])
        app.buttons["Large"].tap()
        waitFor(app.staticTexts["pear, m, l, date"])
    }

    func testTitlesAMenuPickerWithItsLabel() {
        openPage("sn-menu")
        let options = app.buttons["Options"]
        waitFor(options)
        options.tap()
        let sort = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sort by'")).firstMatch
        waitFor(sort)
        sort.tap()
        waitFor(app.buttons["Date"])
    }

    func testChecksOneRadioOfAGroup() {
        openPage("input-checkbox")
        let size = app.staticTexts["Size: m"]
        waitFor(size)
        let large = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Large'")).firstMatch
        large.tap()
        waitFor(app.staticTexts["Size: l"])
    }

    func testShowsEachDateInputType() {
        openPage("input-date")
        waitFor(app.staticTexts["Picked 2026-12-01, 2026-12-01T09:30, 07:00, 2026-12, 2026-W49"])
        XCTAssertGreaterThanOrEqual(app.datePickers.count, 4)
    }

    func testOpensAndClosesDetails() {
        openPage("details")
        let state = app.staticTexts["details-open"]
        waitFor(state)
        XCTAssertEqual(state.label, "Advanced: closed")
        XCTAssertFalse(app.switches["Debug logging"].exists)
        app.buttons["Advanced"].firstMatch.tap()
        XCTAssertTrue(state.waitForLabel("Advanced: open"))
        waitFor(app.switches["Debug logging"])
    }

    func testRunsALinksClickHandlerBeforeOpeningIt() {
        openPage("a")
        let link = app.links["Open the Svelte site"]
        waitFor(link)
        XCTAssertFalse(app.buttons["Open the Svelte site"].exists)
        waitFor(app.links["docs"])
        link.tap()
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 15), "The link didn't open in Safari.")
        app.activate()
        waitFor(app.staticTexts["Taps: 1"])
    }

    func testPicksOneDayOrSeveral() throws {
        openPage("sn-date-picker")
        let pickup = app.staticTexts["pickup-day"]
        waitFor(pickup)
        XCTAssertEqual(pickup.label, "Pickup: none")
        let calendars = app.datePickers
        XCTAssertGreaterThanOrEqual(calendars.count, 1)
        calendars.firstMatch.buttons.matching(NSPredicate(format: "label CONTAINS ' 15'")).firstMatch.tap()
        XCTAssertTrue(pickup.waitForLabel { $0.hasPrefix("Pickup: 20") && $0.hasSuffix("-15") }, pickup.label)
        let delivery = app.staticTexts["delivery-days"]
        reveal(delivery)
        XCTAssertEqual(delivery.label, "0 days picked")
        let days = app.buttons.matching(NSPredicate(format: "label CONTAINS ' 10'")).allElementsBoundByIndex
        let day = try XCTUnwrap(
            days.first { $0.frame.minY > pickup.frame.maxY && $0.frame.maxY < delivery.frame.minY },
            "\(days.map(\.frame)) between \(pickup.frame) and \(delivery.frame)")
        day.tap()
        XCTAssertTrue(delivery.waitForLabel("1 day picked"), delivery.label)
    }
}
