import XCTest

class UITestCase: XCTestCase {
    var app = XCUIApplication()

    var auditFindings: Array<String> = []

    override func setUp() {
        continueAfterFailure = false
        app.launchArguments = ["-resetStorage"]
        app.launch()
    }

    func tab(_ title: String) {
        guard UIDevice.current.userInterfaceIdiom == .pad else {
            let bar = app.tabBars.buttons[title]
            (bar.exists ? bar : app.buttons[title].firstMatch).tap()
            return
        }
        let cell = app.cells.containing(.staticText, identifier: title).firstMatch
        if !cell.exists || !cell.isHittable { app.buttons["ToggleSideBar"].firstMatch.tap() }
        cell.tap()
    }

    func waitFor(_ element: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
        guard !element.appears(timeout: 5) else { return }
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "screen"
        screenshot.lifetime = .keepAlways
        add(screenshot)
        let tree = XCTAttachment(string: app.debugDescription)
        tree.name = "accessibility tree"
        tree.lifetime = .keepAlways
        add(tree)
        XCTFail("\(element) never appeared", file: file, line: line)
    }

    func attachScreenshot(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func dismissSheet(from element: XCUIElement? = nil) {
        let start =
            element?.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0))
            ?? app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.12))
        start.press(
            forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.98)),
            withVelocity: .fast, thenHoldForDuration: 0)
    }

    func scroll(to element: XCUIElement, attempts: Int = 8) {
        for _ in 0..<attempts where !element.isHittable { app.swipeUp() }
        settle(element)
    }

    func scrollToMiddle(_ element: XCUIElement, attempts: Int = 8) {
        let screen = app.frame
        let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.03, dy: 0.5))
        for _ in 0..<attempts {
            let offset = element.exists ? screen.midY - element.frame.midY : -screen.height
            guard abs(offset) > screen.height / 8 else { break }
            let distance = min(max(offset, -screen.height / 3), screen.height / 3)
            start.press(
                forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: distance)),
                withVelocity: .slow, thenHoldForDuration: 0.3)
        }
        settle(element)
    }

    func flip(_ toggle: XCUIElement) {
        settle(toggle)
        toggle.switches.firstMatch.tap()
    }

    func settle(_ element: XCUIElement, timeout: TimeInterval = 3) {
        guard element.exists else { return }
        var previous = element.frame
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.2))
            let current = element.frame
            if current == previous { return }
            previous = current
        }
    }

    func cancelSearch() {
        app.buttons.matching(NSPredicate(format: "label IN %@", ["Cancel", "Close"])).firstMatch.tap()
    }
}
