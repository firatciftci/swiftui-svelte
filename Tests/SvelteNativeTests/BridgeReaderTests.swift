import Testing

@testable import SvelteNative

struct BridgeReaderTests {
    @Test(arguments: [
        "0", "-0", "7", "-12", "20", "9007199254740991", "-9007199254740991", "9007199254740993", "99999999999999999999",
        "1.5", "-0.25", "10.0", "2e3", "-2E-3", "1e309",
    ])
    func readsNumbersAsDoubleDoes(text: String) throws {
        let bytes = Array("[\(text)]".utf8)
        let value = try bytes.withUnsafeBufferPointer { buffer throws(BridgeError) in
            var reader = BridgeReader(buffer)
            try reader.open()
            return try reader.value()
        }
        let expected = try #require(Double(text))
        guard case let .number(number) = value else {
            Issue.record("\(text) read as \(value)")
            return
        }
        #expect(number == expected)
        #expect(number.sign == expected.sign)
    }
}
