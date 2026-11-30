import XCTest

extension SvelteHostUITests {
    func testSavesDebouncedTextTypedJustBeforeATap() {
        app.terminate()
        app.launchArguments = ["-resetStorage", "-catalog", "textfield"]
        app.launch()
        let bio = app.textViews["Bio"].exists ? app.textViews["Bio"] : app.textFields["Bio"]
        waitFor(bio)
        bio.tap()
        bio.typeText("abc")
        app.buttons["Save bio"].tap()
        waitFor(app.staticTexts["Saved bio: abc"])
    }

    func testReportsTextThatIsNotANumberAndKeepsTheLastNumber() {
        app.terminate()
        app.launchArguments = ["-catalog", "textfield"]
        app.launch()
        let amount = app.textFields["amount"]
        waitFor(amount)
        XCTAssertEqual(amount.value as? String, "$9.99")
        amount.clearText()
        amount.typeText("12.5\n")
        XCTAssertTrue(amount.waitForValue("$12.50"))
        amount.clearText()
        amount.typeText("abc\n")
        XCTAssertTrue(app.staticTexts["Not a price: abc"].appears())
        XCTAssertTrue(amount.waitForValue("$12.50"))
    }
}
