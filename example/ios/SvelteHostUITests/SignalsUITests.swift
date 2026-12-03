import XCTest

final class SignalsUITests: UITestCase {
    func testMovesTheCardAndTheHeaderWithNativeSignals() {
        relaunch(["-catalog", "signals"])
        checkSignalsPage()
    }

    func testMovesTheCardAndTheHeaderWithEventHandlers() {
        relaunch(["-catalog", "signals"])
        waitFor(app.buttons["Event handlers"])
        app.buttons["Event handlers"].tap()
        checkSignalsPage()
    }

    func testMeasuresTheHitchesOfTheSwiftUITwin() throws {
        try measureHitches("SwiftUI", ["-SignalsTwin"])
    }

    func testMeasuresTheHitchesOfNativeSignals() throws {
        try measureHitches("Svelte Native signals", ["-catalog", "signals"])
    }

    func testMeasuresTheHitchesOfEventHandlers() throws {
        try measureHitches("Svelte Native event handlers", ["-catalog", "signals"], mode: "Event handlers")
    }

    private func measureHitches(_ name: String, _ arguments: Array<String>, mode: String? = nil) throws {
        guard ProcessInfo.processInfo.environment["SVELTENATIVE_HITCHES"] == "1" else {
            throw XCTSkip("Set TEST_RUNNER_SVELTENATIVE_HITCHES=1 to measure hitches.")
        }
        relaunch(arguments + ["-countHitches"])
        if let mode {
            waitFor(app.buttons[mode])
            app.buttons[mode].tap()
        }
        waitFor(app.staticTexts["signals-card"])
        let report = app.staticTexts["hitches"]
        waitFor(report)
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        let before = HitchSample(report.label)
        for _ in 0..<5 { performSignalsInteraction() }
        RunLoop.current.run(until: .now.addingTimeInterval(1))
        let after = HitchSample(report.label)
        let line =
            "\(name): \(after.frames - before.frames) frames, \(after.hitches - before.hitches) hitches, "
            + "\(after.hitchTime - before.hitchTime) ms hitching"
        print("HITCHES \(line)")
        let attachment = XCTAttachment(string: line)
        attachment.name = "hitches"
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func relaunch(_ arguments: Array<String>) {
        app.terminate()
        app.launchArguments = arguments
        app.launch()
    }

    private func checkSignalsPage() {
        let card = app.staticTexts["signals-card"]
        waitFor(card)
        XCTAssertEqual(card.label, "Swipes: 0")
        let center = card.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        center.press(forDuration: 0.1, thenDragTo: center.withOffset(CGVector(dx: 180, dy: 20)))
        XCTAssertTrue(card.waitForLabel { $0 == "Swipes: 1" }, card.label)
        RunLoop.current.run(until: .now.addingTimeInterval(1.5))
        let resting = card.frame
        center.press(forDuration: 0.1, thenDragTo: center.withOffset(CGVector(dx: 40, dy: 0)))
        RunLoop.current.run(until: .now.addingTimeInterval(1.5))
        XCTAssertEqual(card.frame.midX, resting.midX, accuracy: 2)
        XCTAssertEqual(card.label, "Swipes: 1")

        app.scrollViews["signals-page"].swipeUp()
        RunLoop.current.run(until: .now.addingTimeInterval(1.5))
        XCTAssertLessThan(card.frame.midY, resting.midY - 30)
    }

    private func performSignalsInteraction() {
        let card = app.staticTexts["signals-card"]
        let page = app.scrollViews["signals-page"]
        let center = card.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        for offset in [CGVector(dx: 160, dy: 40), CGVector(dx: -160, dy: -30), CGVector(dx: 90, dy: 120)] {
            center.press(forDuration: 0.05, thenDragTo: center.withOffset(offset), withVelocity: 300, thenHoldForDuration: 0)
        }
        page.swipeUp(velocity: .fast)
        page.swipeDown(velocity: .fast)
    }
}

private struct HitchSample {
    let frames: Int
    let hitches: Int
    let hitchTime: Int

    init(_ label: String) {
        var values: [String: Int] = [:]
        for pair in label.split(separator: " ") {
            let parts = pair.split(separator: "=")
            if parts.count == 2 { values[String(parts[0])] = Int(parts[1]) }
        }
        frames = values["frames"] ?? 0
        hitches = values["hitches"] ?? 0
        hitchTime = values["hitchms"] ?? 0
    }
}
