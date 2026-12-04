import XCTest

final class SettingsUITests: UITestCase {
    func testDrivesEveryFormControl() {
        tab("Settings")
        waitFor(app.staticTexts["3 to-dos a day"])

        app.buttons["Orange"].tap()
        XCTAssertTrue(app.buttons["Orange"].isSelected)

        let stepper = app.steppers.firstMatch
        stepper.buttons["Increment"].tap()
        stepper.buttons["Increment"].tap()
        waitFor(app.staticTexts["5 to-dos a day"])
        stepper.buttons["Decrement"].tap()
        waitFor(app.staticTexts["4 to-dos a day"])
        waitFor(app.staticTexts["1 of 4 done"])

        let slider = app.sliders.firstMatch
        scrollToMiddle(slider)
        slider.adjust(toNormalizedSliderPosition: 0.2)
        XCTAssertNotEqual(slider.value as? String, "60%")

        let reminder = app.switches["Remind me"]
        scrollToMiddle(reminder)
        flip(reminder)
        XCTAssertTrue(app.staticTexts["Repeat"].disappears(timeout: 5))
        flip(reminder)
        waitFor(app.staticTexts["Repeat"])

        let repeatMenu = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Repeat'")).firstMatch
        XCTAssertEqual(repeatMenu.label, "Repeat, Every day")
        repeatMenu.tap()
        app.buttons["Weekdays"].tap()
        waitFor(app.buttons["Repeat, Weekdays"])

        scrollToMiddle(app.buttons["Tone"])
        app.buttons["Tone"].tap()
        app.buttons["Glass"].tap()
        waitFor(app.buttons["Tone"])
        XCTAssertEqual(app.buttons["Tone"].value as? String, "Glass")

        app.swipeUp()
        waitFor(app.staticTexts["This device"])
        XCTAssertTrue(app.staticTexts["large"].exists)
        XCTAssertTrue(app.staticTexts["light"].exists)
        XCTAssertTrue(app.staticTexts["leftToRight"].exists)
        XCTAssertTrue(app.staticTexts["compact"].exists)
        XCTAssertTrue(
            app.staticTexts.matching(NSPredicate(format: "label MATCHES '[1-9][0-9]* pt top, [1-9][0-9]* pt bottom'")).firstMatch.exists)
        XCTAssertTrue(
            app.staticTexts.matching(NSPredicate(format: "label MATCHES '[1-9][0-9]* × [1-9][0-9]* pt'")).firstMatch.exists)

        tab("To-dos")
        waitFor(app.switches["Render Svelte with SwiftUI"])
        XCTAssertTrue(app.tabBars.buttons["To-dos"].isSelected)
    }

    func testFollowsTheDeviceLanguageAndDirection() {
        app.terminate()
        app.launchArguments = ["-resetStorage", "-AppleLanguages", "(ar)", "-AppleLocale", "ar_EG"]
        app.launch()
        tab("الإعدادات")
        waitFor(app.staticTexts["3 مهام في اليوم"])
        let label = app.staticTexts["3 مهام في اليوم"]
        let stepper = app.steppers.firstMatch
        XCTAssertGreaterThan(label.frame.minX, stepper.buttons.firstMatch.frame.minX)
        attachScreenshot("device-arabic")
        app.swipeUp()
        app.swipeUp()
        waitFor(app.staticTexts["rightToLeft"])
        XCTAssertTrue(app.staticTexts["ar-EG"].exists)
    }

    func testSwitchesLanguageInTheApp() {
        tab("Settings")
        let stepper = app.steppers.firstMatch
        waitFor(app.staticTexts["3 to-dos a day"])
        XCTAssertLessThan(app.staticTexts["3 to-dos a day"].frame.minX, stepper.buttons.firstMatch.frame.minX)

        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Language'")).firstMatch.tap()
        app.buttons["العربية"].tap()
        waitFor(app.tabBars.buttons["الإعدادات"])
        let label = app.staticTexts["3 مهام في اليوم"]
        waitFor(label)
        XCTAssertGreaterThan(label.frame.minX, stepper.buttons.firstMatch.frame.minX)
        attachScreenshot("in-app-arabic")

        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'اللغة'")).firstMatch.tap()
        app.buttons["لغة الجهاز"].tap()
        waitFor(app.tabBars.buttons["Settings"])
        waitFor(app.staticTexts["3 to-dos a day"])
    }
}
