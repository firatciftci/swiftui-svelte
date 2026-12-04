import XCTest

class BenchTestCase: XCTestCase {
    static let bundleIdentifier = ProcessInfo.processInfo.environment["BENCH_BUNDLE_ID"] ?? ""

    lazy var app = XCUIApplication(bundleIdentifier: Self.bundleIdentifier)

    override func setUp() {
        continueAfterFailure = false
        precondition(!Self.bundleIdentifier.isEmpty, "Set BENCH_BUNDLE_ID to the bundle identifier of the app under test.")
        app.launchArguments = ["-benchReset"]
        app.launch()
    }

    override func tearDown() {
        app.terminate()
    }

    func element(_ identifier: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: identifier).firstMatch
    }

    @discardableResult
    func expectElement(_ identifier: String, file: StaticString = #filePath, line: UInt = #line) -> XCUIElement {
        let target = element(identifier)
        XCTAssertTrue(target.waitForExistence(timeout: 10), "\(identifier) never appeared", file: file, line: line)
        return target
    }

    func expectAbsent(_ identifier: String, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(element(identifier).waitForNonExistence(timeout: 10), "\(identifier) should not exist", file: file, line: line)
    }

    func expectLabel(_ identifier: String, _ expected: String, file: StaticString = #filePath, line: UInt = #line) {
        expectProperty("label", of: identifier, equals: expected, file: file, line: line)
    }

    func expectValue(_ identifier: String, _ expected: String, file: StaticString = #filePath, line: UInt = #line) {
        expectProperty("value", of: identifier, equals: expected, file: file, line: line)
    }

    func expectSelected(_ identifier: String, file: StaticString = #filePath, line: UInt = #line) {
        let target = expectElement(identifier, file: file, line: line)
        let selected = XCTNSPredicateExpectation(predicate: NSPredicate(format: "selected == YES"), object: target)
        XCTAssertEqual(XCTWaiter().wait(for: [selected], timeout: 10), .completed, "\(identifier) should be selected", file: file, line: line)
    }

    func expectEnabled(_ identifier: String, _ enabled: Bool, file: StaticString = #filePath, line: UInt = #line) {
        let target = expectElement(identifier, file: file, line: line)
        let format = enabled ? "enabled == YES" : "enabled == NO"
        let state = XCTNSPredicateExpectation(predicate: NSPredicate(format: format), object: target)
        XCTAssertEqual(XCTWaiter().wait(for: [state], timeout: 10), .completed, "\(identifier) should be \(enabled ? "enabled" : "disabled")", file: file, line: line)
    }

    func expectSwitch(_ identifier: String, on: Bool, file: StaticString = #filePath, line: UInt = #line) {
        expectValue(identifier, on ? "1" : "0", file: file, line: line)
    }

    func tap(_ identifier: String, file: StaticString = #filePath, line: UInt = #line) {
        let target = expectElement(identifier, file: file, line: line)
        let notNow = app.buttons["Not Now"]
        if !target.isHittable, notNow.exists {
            notNow.tap()
            _ = notNow.waitForNonExistence(timeout: 5)
        }
        if target.elementType == .switch {
            revealAboveKeyboard(target)
            target.coordinate(withNormalizedOffset: CGVector(dx: 1, dy: 0.5)).withOffset(CGVector(dx: -24, dy: 0)).tap()
        } else {
            target.tap()
        }
    }

    private func revealAboveKeyboard(_ target: XCUIElement) {
        let keyboard = app.keyboards.firstMatch
        guard keyboard.exists else { return }
        let top = keyboard.frame.minY - 64
        guard target.frame.maxY > top else { return }
        let start = app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: app.frame.midX, dy: top - 24))
        start.press(forDuration: 0.1, thenDragTo: start.withOffset(CGVector(dx: 0, dy: top - 24 - target.frame.maxY)))
    }

    func type(_ text: String, into identifier: String, file: StaticString = #filePath, line: UInt = #line) {
        let field = expectElement(identifier, file: file, line: line)
        field.tap()
        if field.elementType == .secureTextField { dismissStrongPassword() }
        field.typeText(text)
    }

    private func dismissStrongPassword() {
        guard app.buttons["GenerateStrongPasswordButton"].waitForExistence(timeout: 2) else { return }
        app.buttons["xmark"].tap()
    }

    func replaceText(in identifier: String, with text: String, file: StaticString = #filePath, line: UInt = #line) {
        let field = expectElement(identifier, file: file, line: line)
        field.coordinate(withNormalizedOffset: CGVector(dx: 0.98, dy: 0.5)).tap()
        let current = (field.value as? String) ?? ""
        field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: current.count))
        field.typeText(text)
    }

    func swipeLeft(on identifier: String, file: StaticString = #filePath, line: UInt = #line) {
        expectElement(identifier, file: file, line: line).swipeLeft()
    }

    func relaunchKeepingState() {
        app.terminate()
        app.launchArguments = []
        app.launch()
    }

    private func expectProperty(_ property: String, of identifier: String, equals expected: String, file: StaticString, line: UInt) {
        let target = expectElement(identifier, file: file, line: line)
        let matches = XCTNSPredicateExpectation(predicate: NSPredicate(format: "\(property) == %@", expected), object: target)
        XCTAssertEqual(XCTWaiter().wait(for: [matches], timeout: 10), .completed, "\(identifier) should have \(property) \"\(expected)\", but it reads \"\(target.value(forKey: property).map { "\($0)" } ?? "")\"", file: file, line: line)
    }
}
