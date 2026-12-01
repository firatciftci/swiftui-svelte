import Foundation
import JavaScriptCore
import Testing

@testable import SvelteNative

struct ClipboardTests {
    #if os(iOS)
        @Test func rejectsAClipboardReadThatTheSystemDenies() async throws {
            let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
            let runtime = SvelteRuntime(source: .bundle(url))
            runtime.start()
            _ = runtime.evaluate {
                $0.evaluateScript(
                    """
                    globalThis.outcome = null;
                    navigator.clipboard.writeText("Svelte Native").then(() => navigator.clipboard.readText()).then(
                      (text) => (outcome = `read ${JSON.stringify(text)}`),
                      (error) => (outcome = `${error.name}: ${error.message}`),
                    );
                    """) != nil
            }
            try await eventually { runtime.evaluate { $0.evaluateScript("outcome")?.isString } == true }
            #expect(
                runtime.evaluate { $0.evaluateScript("outcome")?.toString() }
                    == "NotAllowedError: The system didn't allow the app to read the clipboard.")
        }
    #endif
}
