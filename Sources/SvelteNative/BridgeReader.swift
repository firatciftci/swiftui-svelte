struct BridgeError: Error, CustomStringConvertible {
    let description: String
}

struct BridgeReader {
    private let bytes: UnsafeBufferPointer<UInt8>
    private var index = 0
    private var depth = 0
    private var isFirst = true
    static let maximumDepth = 512
    static let maximumInteger = (1 << 53) - 1

    init(_ bytes: UnsafeBufferPointer<UInt8>) {
        self.bytes = bytes
    }

    private func fail(_ message: String) -> BridgeError {
        BridgeError(description: "\(message) at byte \(index)")
    }

    private func text(_ range: Range<Int>) -> String {
        String(unsafeUninitializedCapacity: range.count) { buffer in
            _ = buffer.initialize(fromContentsOf: bytes[range])
            return range.count
        }
    }

    private var current: UInt8? {
        index < bytes.count ? bytes[index] : nil
    }

    private var isDigit: Bool {
        current.map { (0x30...0x39).contains($0) } ?? false
    }

    private mutating func skipWhitespace() {
        while let byte = current, byte == 0x20 || byte == 0x0A || byte == 0x0D || byte == 0x09 {
            index += 1
        }
    }

    private mutating func expect(_ byte: UInt8) throws(BridgeError) {
        skipWhitespace()
        guard current == byte else { throw fail("Expected \(Character(Unicode.Scalar(byte)))") }
        index += 1
    }

    private mutating func element() throws(BridgeError) {
        if isFirst {
            isFirst = false
        } else {
            try expect(UInt8(ascii: ","))
        }
        skipWhitespace()
    }

    mutating func open() throws(BridgeError) {
        try expect(UInt8(ascii: "["))
        isFirst = true
    }

    mutating func isAtEnd() throws(BridgeError) -> Bool {
        skipWhitespace()
        guard let byte = current else { throw fail("Unterminated batch") }
        guard byte == UInt8(ascii: "]") else { return false }
        index += 1
        return true
    }

    mutating func int() throws(BridgeError) -> Int {
        try element()
        let isNegative = current == UInt8(ascii: "-")
        if isNegative { index += 1 }
        guard isDigit else { throw fail("Expected an integer") }
        if current == UInt8(ascii: "0") {
            index += 1
            guard !isDigit else { throw fail("Leading zero in an integer") }
            return 0
        }
        var value = 0
        while let byte = current, (0x30...0x39).contains(byte) {
            value = value * 10 + Int(byte - 0x30)
            guard value <= Self.maximumInteger else { throw fail("Integer out of range") }
            index += 1
        }
        return isNegative ? -value : value
    }

    mutating func string() throws(BridgeError) -> String {
        try element()
        return try rawString()
    }

    private mutating func rawString() throws(BridgeError) -> String {
        guard current == UInt8(ascii: "\"") else { throw fail("Expected a string") }
        index += 1
        let start = index
        while let byte = current, byte != UInt8(ascii: "\""), byte != UInt8(ascii: "\\"), byte >= 0x20 {
            index += 1
        }
        guard let byte = current else { throw fail("Unterminated string") }
        if byte == UInt8(ascii: "\"") {
            index += 1
            return text(start..<index - 1)
        }
        var scalars = String.UnicodeScalarView()
        var runStart = start
        while true {
            guard let byte = current else { throw fail("Unterminated string") }
            guard byte >= 0x20 else { throw fail("Control character in a string") }
            if byte == UInt8(ascii: "\"") || byte == UInt8(ascii: "\\") {
                if runStart < index {
                    scalars.append(
                        contentsOf: text(runStart..<index)
                            .unicodeScalars)
                }
                index += 1
                if byte == UInt8(ascii: "\"") { return String(scalars) }
                scalars.append(try escape())
                runStart = index
            } else {
                index += 1
            }
        }
    }

    private mutating func escape() throws(BridgeError) -> Unicode.Scalar {
        guard let byte = current else { throw fail("Unterminated escape") }
        index += 1
        switch byte {
        case UInt8(ascii: "\""): return "\""
        case UInt8(ascii: "\\"): return "\\"
        case UInt8(ascii: "/"): return "/"
        case UInt8(ascii: "b"): return "\u{08}"
        case UInt8(ascii: "f"): return "\u{0C}"
        case UInt8(ascii: "n"): return "\n"
        case UInt8(ascii: "r"): return "\r"
        case UInt8(ascii: "t"): return "\t"
        case UInt8(ascii: "u"):
            let high = try hex()
            if (0xD800..<0xDC00).contains(high), current == UInt8(ascii: "\\"),
                index + 1 < bytes.count, bytes[index + 1] == UInt8(ascii: "u")
            {
                let mark = index
                index += 2
                let low = try hex()
                if (0xDC00..<0xE000).contains(low),
                    let scalar = Unicode.Scalar(0x10000 + ((high - 0xD800) << 10) + (low - 0xDC00))
                {
                    return scalar
                }
                index = mark
            }
            return Unicode.Scalar(high) ?? "\u{FFFD}"
        default:
            throw fail("Invalid escape")
        }
    }

    private mutating func hex() throws(BridgeError) -> UInt32 {
        guard index + 4 <= bytes.count else { throw fail("Truncated unicode escape") }
        var value: UInt32 = 0
        for _ in 0..<4 {
            let byte = bytes[index]
            let digit: UInt8
            switch byte {
            case 0x30...0x39: digit = byte - 0x30
            case 0x41...0x46: digit = byte - 0x37
            case 0x61...0x66: digit = byte - 0x57
            default: throw fail("Invalid unicode escape")
            }
            value = value << 4 | UInt32(digit)
            index += 1
        }
        return value
    }

    private mutating func literal(_ word: StaticString, _ value: JSONValue) throws(BridgeError) -> JSONValue {
        let count = word.utf8CodeUnitCount
        guard index + count <= bytes.count,
            word.withUTF8Buffer({ word in (0..<count).allSatisfy { bytes[index + $0] == word[$0] } })
        else { throw fail("Unexpected token") }
        index += count
        return value
    }

    private mutating func digits() throws(BridgeError) {
        guard isDigit else { throw fail("Invalid number") }
        while isDigit { index += 1 }
    }

    private mutating func number() throws(BridgeError) -> JSONValue {
        let start = index
        let isNegative = current == UInt8(ascii: "-")
        if isNegative { index += 1 }
        var whole = 0
        if current == UInt8(ascii: "0") {
            index += 1
            guard !isDigit else { throw fail("Leading zero in a number") }
        } else {
            guard isDigit else { throw fail("Invalid number") }
            while let byte = current, (0x30...0x39).contains(byte) {
                if whole <= Self.maximumInteger { whole = whole * 10 + Int(byte - 0x30) }
                index += 1
            }
        }
        if whole <= Self.maximumInteger, current != UInt8(ascii: "."), current != UInt8(ascii: "e"), current != UInt8(ascii: "E") {
            return .number(isNegative ? -Double(whole) : Double(whole))
        }
        if current == UInt8(ascii: ".") {
            index += 1
            try digits()
        }
        if current == UInt8(ascii: "e") || current == UInt8(ascii: "E") {
            index += 1
            if current == UInt8(ascii: "+") || current == UInt8(ascii: "-") { index += 1 }
            try digits()
        }
        guard let value = Double(text(start..<index)) else { throw fail("Invalid number") }
        return .number(value)
    }

    mutating func value() throws(BridgeError) -> JSONValue {
        try element()
        return try rawValue()
    }

    private mutating func rawValue() throws(BridgeError) -> JSONValue {
        skipWhitespace()
        guard let byte = current else { throw fail("Expected a value") }
        switch byte {
        case UInt8(ascii: "\""):
            return .string(try rawString())
        case UInt8(ascii: "n"):
            return try literal("null", .null)
        case UInt8(ascii: "t"):
            return try literal("true", .bool(true))
        case UInt8(ascii: "f"):
            return try literal("false", .bool(false))
        case UInt8(ascii: "["):
            return try array()
        case UInt8(ascii: "{"):
            return try object()
        default:
            return try number()
        }
    }

    private mutating func array() throws(BridgeError) -> JSONValue {
        try nest()
        let outer = isFirst
        isFirst = true
        var values: Array<JSONValue> = []
        while try !isAtEnd() { values.append(try value()) }
        isFirst = outer
        depth -= 1
        return .array(values)
    }

    private mutating func object() throws(BridgeError) -> JSONValue {
        try nest()
        var values: [String: JSONValue] = [:]
        skipWhitespace()
        if current == UInt8(ascii: "}") {
            index += 1
            depth -= 1
            return .object(values)
        }
        while true {
            skipWhitespace()
            let key = try rawString()
            try expect(UInt8(ascii: ":"))
            values[key] = try rawValue()
            skipWhitespace()
            if current == UInt8(ascii: "}") {
                index += 1
                depth -= 1
                return .object(values)
            }
            try expect(UInt8(ascii: ","))
        }
    }

    private mutating func nest() throws(BridgeError) {
        depth += 1
        guard depth <= Self.maximumDepth else { throw fail("Value nested more than \(Self.maximumDepth) levels deep") }
        index += 1
    }

    mutating func finish() throws(BridgeError) {
        skipWhitespace()
        guard current == nil else { throw fail("Trailing data") }
    }
}

extension JSONValue {
    init(parsing json: String) throws(BridgeError) {
        var json = json
        let result: Result<Self, BridgeError> = json.withUTF8 { bytes in
            var reader = BridgeReader(bytes)
            return Result { () throws(BridgeError) -> Self in
                let value = try reader.value()
                try reader.finish()
                return value
            }
        }
        self = try result.get()
    }
}
