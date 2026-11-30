import Compression
import Foundation

nonisolated struct TextEncodingTables: Sendable {
    static let hole = UInt32.max
    static let shared = load()

    let singleByte: [String: Array<UInt32>]
    let big5: Array<UInt32>
    let eucKR: Array<UInt32>
    let jis0208: Array<UInt32>
    let jis0212: Array<UInt32>
    let gb18030: Array<UInt32>
    let gb18030Ranges: Array<(pointer: Int, codePoint: Int)>

    private static func load() -> Self? {
        guard let url = Bundle.module.url(forResource: "TextEncodings", withExtension: "bin"),
            let compressed = try? Data(contentsOf: url)
        else { return nil }
        var data = Data()
        do {
            let filter = try OutputFilter(.decompress, using: .zlib) { data.append($0 ?? Data()) }
            try filter.write(compressed)
            try filter.finalize()
        } catch {
            return nil
        }
        var offset = data.startIndex
        func varint() -> Int {
            var value = 0
            var shift = 0
            while offset < data.endIndex {
                let byte = Int(data[offset])
                offset += 1
                value |= (byte & 0x7F) << shift
                if byte < 0x80 { break }
                shift += 7
            }
            return value
        }
        func table() -> Array<UInt32> {
            let count = varint()
            var entries = Array<UInt32>(repeating: hole, count: count)
            var previous = 0
            for pointer in 0..<count {
                let value = varint()
                guard value > 0 else { continue }
                let change = value - 1
                previous += change.isMultiple(of: 2) ? change / 2 : -(change + 1) / 2
                entries[pointer] = UInt32(previous)
            }
            return entries
        }
        var singleByte: [String: Array<UInt32>] = [:]
        for name in TextEncodingNames.singleByte { singleByte[name] = table() }
        singleByte["iso-8859-8-i"] = singleByte["iso-8859-8"]
        let big5 = table()
        let eucKR = table()
        let jis0208 = table()
        let jis0212 = table()
        let gb18030 = table()
        var ranges: Array<(pointer: Int, codePoint: Int)> = []
        var pointer = 0
        var codePoint = 0
        for _ in 0..<varint() {
            pointer += varint()
            codePoint += varint()
            ranges.append((pointer, codePoint))
        }
        return Self(
            singleByte: singleByte, big5: big5, eucKR: eucKR, jis0208: jis0208, jis0212: jis0212, gb18030: gb18030,
            gb18030Ranges: ranges)
    }

    static func lookup(_ table: Array<UInt32>, _ pointer: Int?) -> UInt32? {
        guard let pointer, table.indices.contains(pointer), table[pointer] != hole else { return nil }
        return table[pointer]
    }

    func gb18030RangesCodePoint(_ pointer: Int) -> UInt32? {
        if (pointer > 39419 && pointer < 189_000) || pointer > 1_237_575 { return nil }
        if pointer == 7457 { return 0xE7C7 }
        guard let range = gb18030Ranges.last(where: { $0.pointer <= pointer }) else { return nil }
        return UInt32(range.codePoint + pointer - range.pointer)
    }
}

nonisolated private struct ByteQueue {
    private var items: Array<Int?> = []

    mutating func prepend(_ bytes: Int?...) {
        items.insert(contentsOf: bytes, at: 0)
    }

    mutating func next() -> Int?? {
        guard !items.isEmpty else { return .none }
        return .some(items.removeFirst())
    }
}

nonisolated private enum Step {
    case next
    case finished
    case error
    case emit(UInt32)
    case emitPair(UInt32, UInt32)
}

nonisolated private func isASCII(_ byte: Int) -> Bool { byte < 0x80 }

nonisolated private enum Machine {
    case singleByte(Array<UInt32>)
    case userDefined
    case utf16(isBigEndian: Bool, lead: Int?, surrogate: Int?)
    case gb18030(GB18030)
    case big5(lead: Int)
    case eucJP(lead: Int, isJIS0212: Bool)
    case iso2022JP(ISO2022JP)
    case shiftJIS(lead: Int)
    case eucKR(lead: Int)

    struct GB18030 {
        var first = 0
        var second = 0
        var third = 0
    }

    struct ISO2022JP {
        enum State { case ascii, roman, katakana, leadByte, trailByte, escapeStart, escape }
        var state = State.ascii
        var output = State.ascii
        var lead = 0
        var isOutput = false
    }

    static func make(_ encoding: String, _ tables: TextEncodingTables) -> Self? {
        if let table = tables.singleByte[encoding] { return .singleByte(table) }
        switch encoding {
        case "x-user-defined": return .userDefined
        case "utf-16be": return .utf16(isBigEndian: true, lead: nil, surrogate: nil)
        case "utf-16le": return .utf16(isBigEndian: false, lead: nil, surrogate: nil)
        case "gbk", "gb18030": return .gb18030(GB18030())
        case "big5": return .big5(lead: 0)
        case "euc-jp": return .eucJP(lead: 0, isJIS0212: false)
        case "iso-2022-jp": return .iso2022JP(ISO2022JP())
        case "shift_jis": return .shiftJIS(lead: 0)
        case "euc-kr": return .eucKR(lead: 0)
        default: return nil
        }
    }

    mutating func step(_ byte: Int?, _ queue: inout ByteQueue, _ tables: TextEncodingTables) -> Step {
        switch self {
        case .singleByte(let table):
            guard let byte else { return .finished }
            if isASCII(byte) { return .emit(UInt32(byte)) }
            return TextEncodingTables.lookup(table, byte - 0x80).map(Step.emit) ?? .error
        case .userDefined:
            guard let byte else { return .finished }
            return .emit(UInt32(isASCII(byte) ? byte : 0xF780 + byte - 0x80))
        case let .utf16(isBigEndian, lead, surrogate):
            return utf16(byte, isBigEndian, lead, surrogate, &queue)
        case .gb18030(let lead):
            return gb18030(byte, lead, &queue, tables)
        case .big5(let lead):
            return big5(byte, lead, &queue, tables)
        case let .eucJP(lead, isJIS0212):
            return eucJP(byte, lead, isJIS0212, &queue, tables)
        case .iso2022JP(var decoder):
            let step = Self.iso2022JP(byte, &decoder, &queue, tables)
            self = .iso2022JP(decoder)
            return step
        case .shiftJIS(let lead):
            return shiftJIS(byte, lead, &queue, tables)
        case .eucKR(let lead):
            return eucKR(byte, lead, &queue, tables)
        }
    }

    private mutating func utf16(
        _ byte: Int?, _ isBigEndian: Bool, _ lead: Int?, _ surrogate: Int?, _ queue: inout ByteQueue
    ) -> Step {
        guard let byte else {
            self = .utf16(isBigEndian: isBigEndian, lead: nil, surrogate: nil)
            return lead == nil && surrogate == nil ? .finished : .error
        }
        guard let lead else {
            self = .utf16(isBigEndian: isBigEndian, lead: byte, surrogate: surrogate)
            return .next
        }
        let unit = isBigEndian ? lead << 8 | byte : byte << 8 | lead
        if let surrogate {
            self = .utf16(isBigEndian: isBigEndian, lead: nil, surrogate: nil)
            if (0xDC00...0xDFFF).contains(unit) {
                return .emit(UInt32(0x10000 + ((surrogate - 0xD800) << 10) + unit - 0xDC00))
            }
            if isBigEndian { queue.prepend(unit >> 8, unit & 0xFF) } else { queue.prepend(unit & 0xFF, unit >> 8) }
            return .error
        }
        if (0xD800...0xDBFF).contains(unit) {
            self = .utf16(isBigEndian: isBigEndian, lead: nil, surrogate: unit)
            return .next
        }
        self = .utf16(isBigEndian: isBigEndian, lead: nil, surrogate: nil)
        return (0xDC00...0xDFFF).contains(unit) ? .error : .emit(UInt32(unit))
    }

    private mutating func gb18030(_ byte: Int?, _ lead: GB18030, _ queue: inout ByteQueue, _ tables: TextEncodingTables) -> Step {
        let first = lead.first
        let second = lead.second
        let third = lead.third
        guard let byte else {
            self = .gb18030(GB18030())
            return first == 0 && second == 0 && third == 0 ? .finished : .error
        }
        if third != 0 {
            self = .gb18030(GB18030())
            guard (0x30...0x39).contains(byte) else {
                queue.prepend(second, third, byte)
                return .error
            }
            let pointer = (((first - 0x81) * 10 + second - 0x30) * 126 + third - 0x81) * 10 + byte - 0x30
            return tables.gb18030RangesCodePoint(pointer).map(Step.emit) ?? .error
        }
        if second != 0 {
            if (0x81...0xFE).contains(byte) {
                self = .gb18030(GB18030(first: first, second: second, third: byte))
                return .next
            }
            self = .gb18030(GB18030())
            queue.prepend(second, byte)
            return .error
        }
        if first != 0 {
            if (0x30...0x39).contains(byte) {
                self = .gb18030(GB18030(first: first, second: byte))
                return .next
            }
            self = .gb18030(GB18030())
            let offset = byte < 0x7F ? 0x40 : 0x41
            let pointer = (0x40...0x7E).contains(byte) || (0x80...0xFE).contains(byte) ? (first - 0x81) * 190 + byte - offset : nil
            if let codePoint = TextEncodingTables.lookup(tables.gb18030, pointer) { return .emit(codePoint) }
            if isASCII(byte) { queue.prepend(byte) }
            return .error
        }
        if isASCII(byte) { return .emit(UInt32(byte)) }
        if byte == 0x80 { return .emit(0x20AC) }
        guard (0x81...0xFE).contains(byte) else { return .error }
        self = .gb18030(GB18030(first: byte))
        return .next
    }

    private mutating func big5(_ byte: Int?, _ lead: Int, _ queue: inout ByteQueue, _ tables: TextEncodingTables) -> Step {
        guard let byte else {
            self = .big5(lead: 0)
            return lead == 0 ? .finished : .error
        }
        if lead != 0 {
            self = .big5(lead: 0)
            let offset = byte < 0x7F ? 0x40 : 0x62
            let pointer = (0x40...0x7E).contains(byte) || (0xA1...0xFE).contains(byte) ? (lead - 0x81) * 157 + byte - offset : nil
            switch pointer {
            case 1133: return .emitPair(0x00CA, 0x0304)
            case 1135: return .emitPair(0x00CA, 0x030C)
            case 1164: return .emitPair(0x00EA, 0x0304)
            case 1166: return .emitPair(0x00EA, 0x030C)
            default: break
            }
            if let codePoint = TextEncodingTables.lookup(tables.big5, pointer) { return .emit(codePoint) }
            if isASCII(byte) { queue.prepend(byte) }
            return .error
        }
        if isASCII(byte) { return .emit(UInt32(byte)) }
        guard (0x81...0xFE).contains(byte) else { return .error }
        self = .big5(lead: byte)
        return .next
    }

    private mutating func eucJP(
        _ byte: Int?, _ lead: Int, _ isJIS0212: Bool, _ queue: inout ByteQueue, _ tables: TextEncodingTables
    ) -> Step {
        guard let byte else {
            self = .eucJP(lead: 0, isJIS0212: false)
            return lead == 0 ? .finished : .error
        }
        if lead == 0x8E, (0xA1...0xDF).contains(byte) {
            self = .eucJP(lead: 0, isJIS0212: false)
            return .emit(UInt32(0xFF61 - 0xA1 + byte))
        }
        if lead == 0x8F, (0xA1...0xFE).contains(byte) {
            self = .eucJP(lead: byte, isJIS0212: true)
            return .next
        }
        if lead != 0 {
            self = .eucJP(lead: 0, isJIS0212: false)
            let pointer = (0xA1...0xFE).contains(lead) && (0xA1...0xFE).contains(byte) ? (lead - 0xA1) * 94 + byte - 0xA1 : nil
            if let codePoint = TextEncodingTables.lookup(isJIS0212 ? tables.jis0212 : tables.jis0208, pointer) {
                return .emit(codePoint)
            }
            if isASCII(byte) { queue.prepend(byte) }
            return .error
        }
        if isASCII(byte) { return .emit(UInt32(byte)) }
        guard byte == 0x8E || byte == 0x8F || (0xA1...0xFE).contains(byte) else { return .error }
        self = .eucJP(lead: byte, isJIS0212: false)
        return .next
    }

    private static func iso2022JP(
        _ byte: Int?, _ decoder: inout ISO2022JP, _ queue: inout ByteQueue, _ tables: TextEncodingTables
    ) -> Step {
        switch decoder.state {
        case .ascii, .roman, .katakana, .leadByte:
            guard let byte else { return .finished }
            if byte == 0x1B {
                decoder.state = .escapeStart
                return .next
            }
            decoder.isOutput = false
            switch decoder.state {
            case .ascii where byte <= 0x7F && byte != 0x0E && byte != 0x0F:
                return .emit(UInt32(byte))
            case .roman where byte == 0x5C:
                return .emit(0x00A5)
            case .roman where byte == 0x7E:
                return .emit(0x203E)
            case .roman where byte <= 0x7F && byte != 0x0E && byte != 0x0F:
                return .emit(UInt32(byte))
            case .katakana where (0x21...0x5F).contains(byte):
                return .emit(UInt32(0xFF61 - 0x21 + byte))
            case .leadByte where (0x21...0x7E).contains(byte):
                decoder.lead = byte
                decoder.state = .trailByte
                return .next
            default:
                return .error
            }
        case .trailByte:
            guard let byte else {
                decoder.state = .leadByte
                queue.prepend(nil)
                return .error
            }
            if byte == 0x1B {
                decoder.state = .escapeStart
                return .error
            }
            decoder.state = .leadByte
            guard (0x21...0x7E).contains(byte) else { return .error }
            let pointer = (decoder.lead - 0x21) * 94 + byte - 0x21
            return TextEncodingTables.lookup(tables.jis0208, pointer).map(Step.emit) ?? .error
        case .escapeStart:
            if let byte, byte == 0x24 || byte == 0x28 {
                decoder.lead = byte
                decoder.state = .escape
                return .next
            }
            queue.prepend(byte)
            decoder.isOutput = false
            decoder.state = decoder.output
            return .error
        case .escape:
            let lead = decoder.lead
            decoder.lead = 0
            let state: ISO2022JP.State? =
                switch (lead, byte) {
                case (0x28, 0x42): .ascii
                case (0x28, 0x4A): .roman
                case (0x28, 0x49): .katakana
                case (0x24, 0x40), (0x24, 0x42): .leadByte
                default: nil
                }
            if let state {
                decoder.state = state
                decoder.output = state
                let wasOutput = decoder.isOutput
                decoder.isOutput = true
                return wasOutput ? .error : .next
            }
            queue.prepend(lead, byte)
            decoder.isOutput = false
            decoder.state = decoder.output
            return .error
        }
    }

    private mutating func shiftJIS(_ byte: Int?, _ lead: Int, _ queue: inout ByteQueue, _ tables: TextEncodingTables) -> Step {
        guard let byte else {
            self = .shiftJIS(lead: 0)
            return lead == 0 ? .finished : .error
        }
        if lead != 0 {
            self = .shiftJIS(lead: 0)
            let offset = byte < 0x7F ? 0x40 : 0x41
            let leadOffset = lead < 0xA0 ? 0x81 : 0xC1
            let pointer = (0x40...0x7E).contains(byte) || (0x80...0xFC).contains(byte) ? (lead - leadOffset) * 188 + byte - offset : nil
            if let pointer, (8836...10715).contains(pointer) { return .emit(UInt32(0xE000 - 8836 + pointer)) }
            if let codePoint = TextEncodingTables.lookup(tables.jis0208, pointer) { return .emit(codePoint) }
            if isASCII(byte) { queue.prepend(byte) }
            return .error
        }
        if isASCII(byte) || byte == 0x80 { return .emit(UInt32(byte)) }
        if (0xA1...0xDF).contains(byte) { return .emit(UInt32(0xFF61 - 0xA1 + byte)) }
        guard (0x81...0x9F).contains(byte) || (0xE0...0xFC).contains(byte) else { return .error }
        self = .shiftJIS(lead: byte)
        return .next
    }

    private mutating func eucKR(_ byte: Int?, _ lead: Int, _ queue: inout ByteQueue, _ tables: TextEncodingTables) -> Step {
        guard let byte else {
            self = .eucKR(lead: 0)
            return lead == 0 ? .finished : .error
        }
        if lead != 0 {
            self = .eucKR(lead: 0)
            let pointer = (0x41...0xFE).contains(byte) ? (lead - 0x81) * 190 + byte - 0x41 : nil
            if let codePoint = TextEncodingTables.lookup(tables.eucKR, pointer) { return .emit(codePoint) }
            if isASCII(byte) { queue.prepend(byte) }
            return .error
        }
        if isASCII(byte) { return .emit(UInt32(byte)) }
        guard (0x81...0xFE).contains(byte) else { return .error }
        self = .eucKR(lead: byte)
        return .next
    }
}

nonisolated final class NativeTextDecoder {
    let encoding: String
    private let isFatal: Bool
    private let tables: TextEncodingTables?
    private var machine: Machine?
    private var queue = ByteQueue()
    private var pending = Array<UInt8>()

    init?(label: String, isFatal: Bool) {
        guard let encoding = TextEncodingNames.labels[label] else { return nil }
        if encoding == "utf-8" {
            tables = nil
            machine = nil
        } else {
            guard let tables = TextEncodingTables.shared, let machine = Machine.make(encoding, tables) else { return nil }
            self.tables = tables
            self.machine = machine
        }
        self.encoding = encoding
        self.isFatal = isFatal
    }

    private func reset() {
        machine = tables.flatMap { Machine.make(encoding, $0) }
        queue = ByteQueue()
        pending = []
    }

    func decode(_ bytes: UnsafeRawBufferPointer, isStream: Bool) -> String? {
        guard let tables, machine != nil else {
            guard !pending.isEmpty else { return decodeUTF8(bytes, isStream: isStream) }
            let joined = pending + Array(bytes)
            pending = []
            return joined.withUnsafeBytes { decodeUTF8($0, isStream: isStream) }
        }
        var output = String.UnicodeScalarView()
        var index = 0
        while true {
            let byte: Int?
            if let next = queue.next() {
                byte = next
            } else if index < bytes.count {
                byte = Int(bytes[index])
                index += 1
            } else if isStream {
                return String(output)
            } else {
                byte = nil
            }
            switch machine?.step(byte, &queue, tables) ?? .finished {
            case .next:
                continue
            case .finished:
                reset()
                return String(output)
            case .error:
                if isFatal {
                    reset()
                    return nil
                }
                output.append("\u{FFFD}")
            case .emit(let codePoint):
                output.append(Unicode.Scalar(codePoint) ?? "\u{FFFD}")
            case let .emitPair(first, second):
                output.append(Unicode.Scalar(first) ?? "\u{FFFD}")
                output.append(Unicode.Scalar(second) ?? "\u{FFFD}")
            }
        }
    }

    private func decodeUTF8(_ bytes: UnsafeRawBufferPointer, isStream: Bool) -> String? {
        let end = bytes.count - (isStream ? Self.incompleteTail(bytes) : 0)
        let body = UnsafeRawBufferPointer(rebasing: bytes[..<end])
        guard let text = isFatal ? String(validating: body, as: UTF8.self) : String(decoding: body, as: Unicode.UTF8.self)
        else { return nil }
        pending = Array(bytes[end...])
        return text
    }

    private static func incompleteTail(_ bytes: UnsafeRawBufferPointer) -> Int {
        for back in stride(from: 1, through: min(3, bytes.count), by: 1) {
            let lead = bytes[bytes.count - back]
            if lead & 0xC0 == 0x80 { continue }
            let needed =
                switch lead {
                case 0xC2...0xDF: 2
                case 0xE0...0xEF: 3
                case 0xF0...0xF4: 4
                default: 0
                }
            guard needed > back else { return 0 }
            guard back > 1 else { return back }
            let second = bytes[bytes.count - back + 1]
            let lower: UInt8 = lead == 0xE0 ? 0xA0 : lead == 0xF0 ? 0x90 : 0x80
            let upper: UInt8 = lead == 0xED ? 0x9F : lead == 0xF4 ? 0x8F : 0xBF
            return (lower...upper).contains(second) ? back : 0
        }
        return 0
    }
}
