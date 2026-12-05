import XCTest

final class ProbeDevtoolsUITests: UITestCase {
    func testReadsACatalogPageTreeAndTapsAButtonThroughTheProbeLink() throws {
        launch(["-resetStorage", "-catalog", "button"])
        waitFor(app.buttons["Add one"])
        let tree = try XCTUnwrap(HostLink.shared.inspect(#"{"op":"tree"}"#))
        XCTAssertTrue(tree.contains(#""label":"Add one","name":"button""#), tree)
        let ones = app.staticTexts.matching(NSPredicate(format: "label == '1'"))
        let before = ones.count
        let tap = try XCTUnwrap(HostLink.shared.inspect(#"{"op":"tap","target":{"label":"Add one"}}"#))
        XCTAssertTrue(tap.contains(#""path":"accessibility""#), tap)
        XCTAssertTrue(soon { ones.count == before + 1 }, "The count didn't change after the tap.")
    }
}
