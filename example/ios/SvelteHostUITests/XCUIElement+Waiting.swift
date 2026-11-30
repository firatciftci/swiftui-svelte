import XCTest

extension XCUIElement {
    func appears(timeout: TimeInterval = 5) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while !exists, Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return exists
    }

    func clearText() {
        coordinate(withNormalizedOffset: CGVector(dx: 0.98, dy: 0.5)).tap()
        let count = (value as? String)?.count ?? 0
        typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: count))
    }

    var hasKeyboardFocus: Bool {
        (value(forKey: "hasKeyboardFocus") as? Bool) == true
    }

    func waitForFocus(timeout: TimeInterval = 5) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while !hasKeyboardFocus, Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return hasKeyboardFocus
    }

    func disappears(timeout: TimeInterval = 5) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while exists, Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return !exists
    }

    func waitForLabel(_ label: String, timeout: TimeInterval = 5) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while self.label != label, Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return self.label == label
    }

    func waitForValue(_ value: String, timeout: TimeInterval = 5) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while self.value as? String != value, Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return self.value as? String == value
    }

    func waitForLabel(timeout: TimeInterval = 5, where matches: (String) -> Bool) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while !matches(label), Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return matches(label)
    }

    func waitForLabel(containing text: String, timeout: TimeInterval = 5) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while !label.contains(text), Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return label.contains(text)
    }

    func waitForHittable(timeout: TimeInterval = 5) -> Bool {
        let deadline = Date.now.addingTimeInterval(timeout)
        while !isHittable, Date.now < deadline { RunLoop.current.run(until: .now.addingTimeInterval(0.1)) }
        return isHittable
    }
}
