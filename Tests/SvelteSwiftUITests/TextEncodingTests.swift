import Testing

@testable import SvelteSwiftUI

struct TextEncodingTests {
    private func decode(_ label: String, _ bytes: Array<UInt8>, isFatal: Bool = false) throws -> String? {
        let decoder = try #require(NativeTextDecoder(label: label, isFatal: isFatal))
        return bytes.withUnsafeBytes { decoder.decode($0, isStream: false) }
    }

    @Test func refusesReplacementAndUnknownLabels() {
        for label in ["replacement", "iso-2022-kr", "klingon", "UTF-8"] {
            #expect(NativeTextDecoder(label: label, isFatal: false) == nil)
        }
        #expect(NativeTextDecoder(label: "logical", isFatal: false)?.encoding == "iso-8859-8-i")
        #expect(NativeTextDecoder(label: "unicode", isFatal: false)?.encoding == "utf-16le")
    }

    @Test func holdsBackOnlyAValidIncompleteUTF8Sequence() throws {
        let decoder = try #require(NativeTextDecoder(label: "utf-8", isFatal: false))
        func stream(_ bytes: Array<UInt8>) -> String? { bytes.withUnsafeBytes { decoder.decode($0, isStream: true) } }
        #expect(stream([0x61, 0xF0, 0x9F]) == "a")
        #expect(stream([0x98])?.isEmpty == true)
        #expect(stream([0x80, 0xE0, 0x80]) == "😀\u{FFFD}\u{FFFD}")
        #expect(stream([0xED, 0xA0]) == "\u{FFFD}\u{FFFD}")
        #expect(stream([0xF4, 0x8F])?.isEmpty == true)
        #expect(Array<UInt8>([]).withUnsafeBytes { decoder.decode($0, isStream: false) } == "\u{FFFD}")
        let strict = try #require(NativeTextDecoder(label: "utf-8", isFatal: true))
        #expect(Array<UInt8>([0xC3, 0x28]).withUnsafeBytes { strict.decode($0, isStream: true) } == nil)
        #expect(Array<UInt8>([0x41]).withUnsafeBytes { strict.decode($0, isStream: false) } == "A")
    }

    @Test func decodesBig5LikeTheWHATWGIndex() throws {
        #expect(try decode("big5", [0x87, 0x40, 0x88, 0x63, 0xFA, 0x40]) == "\u{43F0}\u{1EBE}\u{20547}")
        #expect(
            try decode("big5", [0x88, 0x62, 0x88, 0x64, 0x88, 0xA3, 0x88, 0xA5])
                == "\u{CA}\u{304}\u{CA}\u{30C}\u{EA}\u{304}\u{EA}\u{30C}")
        #expect(try decode("big5", [0x80, 0xFF, 0xA4, 0x30]) == "\u{FFFD}\u{FFFD}\u{FFFD}0")
    }

    @Test func decodesGB18030RangesAndItsEdges() throws {
        #expect(try decode("gb18030", [0xA6, 0xD9, 0x81, 0x35, 0xF4, 0x37]) == "\u{FE10}\u{E7C7}")
        #expect(try decode("gb18030", [0x84, 0x31, 0xA4, 0x39, 0x90, 0x30, 0x81, 0x30]) == "\u{FFFF}\u{10000}")
        #expect(try decode("gb18030", [0xE3, 0x32, 0x9A, 0x35]) == "\u{10FFFF}")
        #expect(try decode("gb18030", [0x84, 0x31, 0xA5, 0x30, 0xE3, 0x32, 0x9A, 0x36]) == "\u{FFFD}\u{FFFD}")
        #expect(try decode("gb18030", [0x81, 0x30, 0x20]) == "\u{FFFD}0 ")
        #expect(try decode("gbk", [0x81, 0x30, 0x81, 0x30]) == "\u{80}")
    }

    @Test func decodesShiftJISAndEUCJPEdges() throws {
        #expect(try decode("shift_jis", [0x81, 0x40, 0xF0, 0x40, 0x80, 0xA0, 0xFD]) == "\u{3000}\u{E000}\u{80}\u{FFFD}\u{FFFD}")
        #expect(try decode("euc-jp", [0x8E, 0xE0, 0x8F, 0xA1, 0x41]) == "\u{FFFD}\u{FFFD}A")
        #expect(try decode("euc-kr", [0x81, 0x41, 0xC7, 0x20]) == "\u{AC02}\u{FFFD} ")
    }

    @Test func switchesISO2022JPStatesOnEscapes() throws {
        #expect(try decode("iso-2022-jp", [0x1B, 0x28, 0x4A, 0x5C, 0x7E, 0x1B, 0x28, 0x49, 0x21]) == "¥‾\u{FF61}")
        #expect(try decode("iso-2022-jp", [0x1B, 0x28, 0x42, 0x1B, 0x28, 0x42, 0x61]) == "\u{FFFD}a")
        #expect(try decode("iso-2022-jp", [0x1B, 0x28, 0x58, 0x0E]) == "\u{FFFD}(X\u{FFFD}")
        #expect(try decode("iso-2022-jp", [0x1B, 0x24, 0x42, 0x46, 0x1B, 0x28, 0x42]) == "\u{FFFD}")
    }

    @Test func reportsUnpairedUTF16Surrogates() throws {
        #expect(try decode("utf-16be", [0xD8, 0x3D, 0x00, 0x41, 0xDC, 0x00, 0x00, 0x41, 0x00]) == "\u{FFFD}A\u{FFFD}A\u{FFFD}")
        #expect(try decode("utf-16le", [0x3D, 0xD8, 0x41, 0x00, 0x3D, 0xD8, 0x00, 0xDE]) == "\u{FFFD}A😀")
    }

    @Test func aliasesISO88598IAndKeepsHolesAsErrors() throws {
        #expect(try decode("iso-8859-8-i", [0xE0]) == "\u{5D0}")
        #expect(try decode("windows-1253", [0xAA], isFatal: true) == nil)
    }

    @Test func carriesStateAcrossStreamedChunksAndResetsAfterAFatalError() throws {
        let decoder = try #require(NativeTextDecoder(label: "gb18030", isFatal: false))
        #expect(Array<UInt8>([0x81, 0x30]).withUnsafeBytes { decoder.decode($0, isStream: true) }?.isEmpty == true)
        #expect(Array<UInt8>([0x20]).withUnsafeBytes { decoder.decode($0, isStream: false) } == "\u{FFFD}0 ")
        let strict = try #require(NativeTextDecoder(label: "shift_jis", isFatal: true))
        #expect(Array<UInt8>([0x81]).withUnsafeBytes { strict.decode($0, isStream: false) } == nil)
        #expect(Array<UInt8>([0x93, 0xFA]).withUnsafeBytes { strict.decode($0, isStream: false) } == "日")
    }
}
