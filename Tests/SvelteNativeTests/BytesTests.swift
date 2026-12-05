import Foundation
import Testing

@testable import SvelteNative

struct BytesTests {
    @Test(arguments: ["", "Row 1", "Satır İğdır", "家 🌍👩‍👩‍👧", "a\u{0}b", "ğ×100000"])
    func readsAJavaScriptStringAsNativeUTF8(sample: String) throws {
        let text = sample == "ğ×100000" ? String(repeating: "ğ", count: 100_000) : sample
        let context = try #require(makeTestContext())
        var string = try #require(context.string(text).toString())
        #expect(string == text)
        string.withUTF8 { #expect($0.count == text.utf8.count) }
    }

    @Test func readsAValueThatIsNotAStringAsItsText() throws {
        let context = try #require(makeTestContext())
        #expect(context.evaluateScript("[1, 2]")?.toString() == "1,2")
        #expect(context.evaluateScript("({ toString() { throw new Error('no') } })")?.toString() == nil)
    }

    @Test(arguments: [
        #"Object.defineProperty(view, "byteLength", { value: 1 << 30 });"#,
        #"Object.defineProperty(view, "byteOffset", { value: -8 });"#,
        #"Object.defineProperty(view, "byteOffset", { get() { throw new Error("no"); } });"#,
        #"Object.defineProperty(view, "buffer", { value: {} });"#,
        #"ArrayBuffer.isView = () => { throw new Error("no"); };"#,
    ])
    func readsOnlyTheBytesOfAViewWhoseScriptRedefinesItsBounds(redefinition: String) throws {
        let context = try #require(makeTestContext())
        let view = try #require(
            context.evaluateScript("const view = new Uint8Array([1, 2, 3, 4]).subarray(1, 3); \(redefinition) view"))
        let bytes = view.bytes
        #expect(bytes == nil || bytes == Data([2, 3]))
    }
}
