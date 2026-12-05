import XCTest

final class TextFieldUITests: UITestCase {
    func testSavesDebouncedTextTypedJustBeforeATap() {
        launch(["-resetStorage", "-catalog", "input-text"])
        let bio = app.textFields["Bio"]
        waitFor(bio)
        bio.tap()
        bio.typeText("abc")
        app.buttons["Save bio"].tap()
        waitFor(app.staticTexts["Saved bio: abc"])
    }

    func testMarksTextThatIsNotANumberInvalidAndKeepsTheLastNumber() {
        launch(["-resetStorage", "-catalog", "input-number"])
        let amount = app.textFields["amount"]
        reveal(amount)
        XCTAssertEqual(amount.value as? String, "$9.99")
        amount.clearText()
        amount.typeText("12.5\n")
        XCTAssertTrue(amount.waitForValue("$12.50"))
        XCTAssertTrue(app.staticTexts["Price: 12.5"].appears())
        amount.clearText()
        amount.typeText("abc\n")
        XCTAssertTrue(app.staticTexts["Enter a number."].appears())
        XCTAssertTrue(app.staticTexts["Price: 12.5"].exists)
    }

    func testChecksConstraintsWhenTheFormSubmits() {
        launch(["-resetStorage", "-catalog", "input-text"])
        let website = app.textFields["Website"]
        waitFor(website)
        website.tap()
        website.typeText("http://example.com\n")
        XCTAssertTrue(app.staticTexts["Status: Match the requested format."].appears())
        website.clearText()
        website.typeText("https://example.com\n")
        XCTAssertTrue(app.staticTexts["Status: Submitted"].appears())
    }
}
