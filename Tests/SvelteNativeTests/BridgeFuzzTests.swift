import Foundation
import Testing

@testable import SvelteNative

nonisolated private struct SplitMix: RandomNumberGenerator {
    var state: UInt64

    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var value = state
        value = (value ^ (value >> 30)) &* 0xBF58_476D_1CE4_E5B9
        value = (value ^ (value >> 27)) &* 0x94D0_49BB_1331_11EB
        return value ^ (value >> 31)
    }
}

nonisolated private struct Recording: Decodable {
    struct Step: Decodable {
        let commits: Array<String>
    }

    let steps: Array<Step>
}

nonisolated private let commits: Array<String> = {
    let url = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../conformance/renderer.json")
    guard let data = try? Data(contentsOf: url), let recording = try? JSONDecoder().decode(Recording.self, from: data) else { return [] }
    return recording.steps.flatMap(\.commits)
}()

nonisolated private let tokens: Array<Array<UInt8>> = [
    "[", "]", "{", "}", "\"", "\\", ",", ":", "-", "0", "9", " ", "99999999999999999999", "-1", "1e309", "-0", "\\u0000",
    "\\ud800", "\\uDC00\\uD800", "null", "true", "[[[[[[[[", "]]]]", "7,\"x\",", "2,1,0,1,", "3,1,", "1,1,0,1,0,0,0,", "4,1,0,",
].map { Array($0.utf8) }

nonisolated private func integers(in bytes: Array<UInt8>) -> Array<Range<Int>> {
    var ranges: Array<Range<Int>> = []
    var start: Int?
    for (index, byte) in bytes.enumerated() {
        let isDigit = (0x30...0x39).contains(byte)
        if isDigit, start == nil { start = index }
        if !isDigit, let first = start {
            ranges.append(first..<index)
            start = nil
        }
    }
    if let first = start { ranges.append(first..<bytes.count) }
    return ranges
}

nonisolated private func swappedInteger(_ bytes: inout Array<UInt8>, _ random: inout SplitMix) {
    let ranges = integers(in: bytes)
    guard let target = ranges.randomElement(using: &random), let source = ranges.randomElement(using: &random) else { return }
    bytes.replaceSubrange(target, with: Array(bytes[source]))
}

nonisolated private func mutated(_ source: Array<UInt8>, _ random: inout SplitMix) -> Array<UInt8> {
    var bytes = source
    for _ in 0..<Int.random(in: 1...4, using: &random) {
        let index = bytes.isEmpty ? 0 : Int.random(in: 0..<bytes.count, using: &random)
        let length = min(Int.random(in: 1...8, using: &random), bytes.count - index)
        switch Int.random(in: 0..<8, using: &random) {
        case 6, 7:
            swappedInteger(&bytes, &random)
        case 0 where !bytes.isEmpty:
            bytes[index] ^= UInt8(1 << Int.random(in: 0..<8, using: &random))
        case 1 where !bytes.isEmpty:
            bytes[index] = tokens.randomElement(using: &random)?.first ?? 0
        case 2 where length > 0:
            bytes.removeSubrange(index..<index + length)
        case 3 where length > 0:
            bytes.insert(contentsOf: bytes[index..<index + length], at: index)
        case 4:
            bytes.insert(contentsOf: tokens.randomElement(using: &random) ?? [], at: index)
        default:
            bytes.removeSubrange(index..<bytes.count)
        }
    }
    return bytes
}

@MainActor
struct BridgeFuzzTests {
    @Test(arguments: [UInt64(1), 2, 3, 4])
    func rejectsMutatedBatchesWithoutCrashing(seed: UInt64) {
        #expect(commits.count > 50)
        var random = SplitMix(state: seed)
        var rejected = 0
        for iteration in 0..<1500 {
            let step = Int.random(in: 0..<commits.count, using: &random)
            let store = NodeStore()
            for commit in commits[..<step] { store.apply(commit) }
            let before = dump(store.root)
            let bytes = mutated(Array(commits[step].utf8), &random)
            let mutant = String(bytes: bytes, encoding: .utf8) ?? String(bytes: bytes, encoding: .isoLatin1) ?? ""
            if store.apply(mutant) {
                #expect(store.error == nil, "seed \(seed), iteration \(iteration): \(mutant.prefix(200))")
                continue
            }
            rejected += 1
            #expect(store.error?.isEmpty == false, "seed \(seed), iteration \(iteration) gave no error: \(mutant.prefix(200))")
            #expect(dump(store.root) == before, "seed \(seed), iteration \(iteration) changed the tree: \(mutant.prefix(200))")
        }
        #expect(rejected > 300)
    }

    @Test(arguments: [
        "[1 2]", "[1,]", "[,1]", "[1,,2]", "01", "-01", "+1", "1.", ".5", "1e", "1e+", "-", "\"a\u{0A}b\"", "\"a\u{09}b\"",
        #"{"a":1,}"#, #"{"a":1 "b":2}"#, #"{"a" 1}"#, "[1]]", "nul", "[true false]",
    ])
    func refusesTextThatIsNotJSON(text: String) {
        #expect(throws: BridgeError.self) { try JSONValue(parsing: text) }
    }

    @Test func readsJSON() throws {
        let value = try JSONValue(parsing: #" [ 0 , -0.5e+2 , 1E3 , "aé\n" , { "k" : [ true , null ] , "e" : { } } , [ ] ] "#)
        #expect(value == [0, -50, 1000, "a\u{E9}\n", ["k": [true, .null], "e": [:]], []])
    }

    @Test func refusesIntegersThatJavaScriptCantRepresentExactly() {
        let store = NodeStore()
        #expect(store.apply("[0,1,5,0,3,9007199254740991]"))
        #expect(!store.apply("[3,9007199254740992]"))
        #expect(!store.apply("[3,-9223372036854775808]"))
        #expect(!store.apply("[3,99999999999999999999]"))
    }
}
