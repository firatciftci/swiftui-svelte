import XCTest

final class TextFieldUITests: UITestCase {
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

    func testReadsWebAddressesAndNamesIntoValues() {
        app.terminate()
        app.launchArguments = ["-catalog", "textfield"]
        app.launch()
        let website = app.textFields["website"]
        waitFor(website)
        website.tap()
        website.typeText("example.com/docs\n")
        XCTAssertTrue(app.staticTexts["Website: https://example.com/docs"].appears())
        XCTAssertTrue(website.waitForValue("https://example.com/docs"))
        website.clearText()
        website.typeText("not a url\n")
        XCTAssertTrue(website.waitForValue("https://example.com/docs"))
        let name = app.textFields["name"]
        name.tap()
        name.typeText("Grace Hopper\n")
        XCTAssertTrue(app.staticTexts["First: Grace, last: Hopper"].appears())
    }
}
