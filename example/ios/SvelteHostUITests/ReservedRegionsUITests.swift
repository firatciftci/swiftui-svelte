import XCTest

final class ReservedRegionsUITests: UITestCase {
    func testReportsTheCameraOutsideTheSafeArea() throws {
        let isDuo = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] == "iPhone19,4"
        let reportsTheIsland = ProcessInfo.processInfo.isOperatingSystemAtLeast(
            OperatingSystemVersion(majorVersion: 27, minorVersion: 2, patchVersion: 0))
        try XCTSkipUnless(isDuo || reportsTheIsland, "iOS 27.1 reports no reserved region for the Dynamic Island.")
        app.terminate()
        app.launchArguments = ["-catalog", "lifecycle"]
        app.launch()
        let screen = app.staticTexts["root-regions"]
        let stack = app.staticTexts["stack-regions"]
        XCTAssertTrue(screen.waitForExistence(timeout: 10))
        XCTAssertTrue(screen.waitForLabel(containing: "occlusion at "), screen.label)
        XCTAssertTrue(stack.waitForLabel("This stack: none"), stack.label)
        let numbers = screen.label.split { !"-0123456789".contains($0) }.compactMap { Double($0) }
        let width = numbers[0]
        let height = numbers[1]
        let regions = stride(from: 2, to: numbers.count - 3, by: 4).map { Array(numbers[$0..<$0 + 4]) }
        let outside = regions.filter { $0[0] < 0 || $0[1] < 0 || $0[0] + $0[2] > width || $0[1] + $0[3] > height }
        XCTAssertFalse(outside.isEmpty, screen.label)
    }
}
