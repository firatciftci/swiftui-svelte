import Foundation
import Testing

@testable import SvelteNative

@MainActor
struct WebCryptoTests {
    @Test func answersEachSubtleCallOnceAndNeverReadsKeyBytesAsData() async throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        runtime.settle()
        _ = runtime.evaluate {
            _ = $0.evaluateScript(
                """
                globalThis.replies = [];
                const reply = (error, result, outputs) =>
                  replies.push(error == null ? Array.from(outputs[0]).slice(0, 4).join() : JSON.parse(error).name + ": " + JSON.parse(error).message);
                const digest = (data) => JSON.stringify({ method: "digest", args: ["SHA-256", data], keys: [] });
                __nativeSubtle(digest({ $buffer: 0 }), [new Uint8Array([97, 98, 99])], [], reply);
                const key = { type: "secret", extractable: false, algorithm: { name: "HMAC", hash: { name: "SHA-256" }, length: 8 }, usages: ["sign"] };
                __nativeSubtle(JSON.stringify({ method: "digest", args: ["SHA-256", { $buffer: 0 }], keys: [key] }), [], [new Uint8Array([7])], reply);
                __nativeSubtle("not json", [], [], reply);
                """)
        }
        let deadline = ContinuousClock.now + .seconds(5)
        var replies = Array<String>()
        while replies.count < 3, ContinuousClock.now < deadline {
            runtime.settle()
            try await Task.sleep(for: .milliseconds(10))
            let json = runtime.evaluate { $0.evaluateScript("JSON.stringify(replies)")?.toString() }.flatMap(\.self)
            replies = (try? JSONDecoder().decode(Array<String>.self, from: Data((json ?? "[]").utf8))) ?? []
        }
        #expect(
            replies.sorted() == [
                "186,120,22,191",
                "TypeError: The crypto.subtle request is malformed.",
                "TypeError: The data argument is not a BufferSource.",
            ])
    }
}
