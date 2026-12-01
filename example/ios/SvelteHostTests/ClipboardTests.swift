import XCTest

@testable import SvelteNative

@MainActor
final class ClipboardTests: XCTestCase {
    func testReadsBackTextTheAppWrote() throws {
        Clipboard.write("Svelte Native ✓")
        XCTAssertTrue(Clipboard.hasText)
        XCTAssertEqual(try Clipboard.read(), "Svelte Native ✓")
    }
}
