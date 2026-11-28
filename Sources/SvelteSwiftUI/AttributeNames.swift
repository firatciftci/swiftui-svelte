import Foundation

nonisolated enum AttributeNames {
    static func of<T: Decodable>(_: T.Type) -> Set<String> {
        let probe = KeyProbe()
        _ = try? T(from: probe)
        return probe.keys
    }

    static func describe(_ error: any Error, in element: String) -> String {
        switch error {
        case let DecodingError.keyNotFound(key, context):
            "<\(element)> needs the \(name(context.codingPath, key)) attribute."
        case let DecodingError.valueNotFound(type, context), let DecodingError.typeMismatch(type, context):
            "<\(element)>'s \(name(context.codingPath)) attribute should be \(article(type)) \(type)."
        case let DecodingError.dataCorrupted(context):
            "<\(element)>'s \(name(context.codingPath)) attribute isn't valid. \(context.debugDescription)"
        default:
            "<\(element)>'s attributes didn't decode. \(error.localizedDescription)"
        }
    }

    static func path(_ error: any Error) -> String? {
        switch error {
        case let DecodingError.keyNotFound(key, context): name(context.codingPath, key)
        case let DecodingError.valueNotFound(_, context), let DecodingError.typeMismatch(_, context),
            let DecodingError.dataCorrupted(context):
            name(context.codingPath)
        default: nil
        }
    }

    static func describe(_ error: any Error) -> String {
        switch error {
        case let DecodingError.keyNotFound(key, context):
            "It needs \(name(context.codingPath, key))."
        case let DecodingError.valueNotFound(type, context), let DecodingError.typeMismatch(type, context):
            context.codingPath.isEmpty
                ? "It should be \(article(type)) \(type)." : "\(name(context.codingPath)) should be \(article(type)) \(type)."
        case let DecodingError.dataCorrupted(context):
            context.debugDescription
        default:
            error.localizedDescription
        }
    }

    private static func name(_ path: Array<any CodingKey>, _ last: (any CodingKey)? = nil) -> String {
        (path + [last].compactMap(\.self)).map { $0.intValue.map { "[\($0)]" } ?? $0.stringValue }.joined(separator: ".")
    }

    private static func article(_ type: Any.Type) -> String {
        "aeiouAEIOU".contains(String(describing: type).prefix(1)) ? "an" : "a"
    }
}

nonisolated private final class KeyProbe: Decoder {
    var keys: Set<String> = []
    var isNested = false
    let codingPath: Array<any CodingKey> = []
    let userInfo: [CodingUserInfoKey: Any] = [:]

    func container<Key: CodingKey>(keyedBy _: Key.Type) -> KeyedDecodingContainer<Key> {
        KeyedDecodingContainer(KeyedProbe<Key>(probe: self, records: !isNested))
    }

    func unkeyedContainer() -> any UnkeyedDecodingContainer {
        EmptyProbe()
    }

    func singleValueContainer() -> any SingleValueDecodingContainer {
        ValueProbe(probe: self)
    }

    func placeholder<T: Decodable>(_: T.Type) throws -> T {
        let wasNested = isNested
        isNested = true
        defer { isNested = wasNested }
        return try T(from: self)
    }
}

nonisolated private struct KeyedProbe<Key: CodingKey>: KeyedDecodingContainerProtocol {
    let probe: KeyProbe
    let records: Bool
    let codingPath: Array<any CodingKey> = []
    let allKeys: Array<Key> = []

    private func record(_ key: Key) {
        if records { probe.keys.insert(key.stringValue) }
    }

    func contains(_ key: Key) -> Bool {
        record(key)
        return false
    }

    func decodeNil(forKey key: Key) -> Bool {
        record(key)
        return true
    }

    func decode<T: Decodable>(_ type: T.Type, forKey key: Key) throws -> T {
        record(key)
        return try probe.placeholder(type)
    }

    func decodeIfPresent<T: Decodable>(_: T.Type, forKey key: Key) -> T? {
        record(key)
        return nil
    }

    func nestedContainer<NestedKey: CodingKey>(keyedBy _: NestedKey.Type, forKey key: Key) -> KeyedDecodingContainer<NestedKey> {
        record(key)
        return KeyedDecodingContainer(KeyedProbe<NestedKey>(probe: probe, records: false))
    }

    func nestedUnkeyedContainer(forKey key: Key) -> any UnkeyedDecodingContainer {
        record(key)
        return EmptyProbe()
    }

    func superDecoder() -> any Decoder {
        probe
    }

    func superDecoder(forKey key: Key) -> any Decoder {
        record(key)
        return probe
    }
}

nonisolated private struct EmptyProbe: UnkeyedDecodingContainer {
    let codingPath: Array<any CodingKey> = []
    let count: Int? = 0
    let isAtEnd = true
    let currentIndex = 0

    mutating func decodeNil() -> Bool { true }

    mutating func decode<T: Decodable>(_ type: T.Type) throws -> T {
        throw DecodingError.valueNotFound(type, .init(codingPath: codingPath, debugDescription: "A probe has no values."))
    }

    mutating func nestedContainer<NestedKey: CodingKey>(keyedBy _: NestedKey.Type) throws -> KeyedDecodingContainer<NestedKey> {
        throw DecodingError.valueNotFound(Self.self, .init(codingPath: codingPath, debugDescription: "A probe has no values."))
    }

    mutating func nestedUnkeyedContainer() -> any UnkeyedDecodingContainer { self }

    mutating func superDecoder() throws -> any Decoder {
        throw DecodingError.valueNotFound(Self.self, .init(codingPath: codingPath, debugDescription: "A probe has no values."))
    }
}

nonisolated private struct ValueProbe: SingleValueDecodingContainer {
    let probe: KeyProbe
    let codingPath: Array<any CodingKey> = []

    func decodeNil() -> Bool { false }
    func decode(_: Bool.Type) -> Bool { false }
    func decode(_: String.Type) -> String { "" }
    func decode(_: Double.Type) -> Double { 0 }
    func decode(_: Float.Type) -> Float { 0 }
    func decode(_: Int.Type) -> Int { 0 }
    func decode(_: Int8.Type) -> Int8 { 0 }
    func decode(_: Int16.Type) -> Int16 { 0 }
    func decode(_: Int32.Type) -> Int32 { 0 }
    func decode(_: Int64.Type) -> Int64 { 0 }
    func decode(_: UInt.Type) -> UInt { 0 }
    func decode(_: UInt8.Type) -> UInt8 { 0 }
    func decode(_: UInt16.Type) -> UInt16 { 0 }
    func decode(_: UInt32.Type) -> UInt32 { 0 }
    func decode(_: UInt64.Type) -> UInt64 { 0 }
    func decode<T: Decodable>(_ type: T.Type) throws -> T { try probe.placeholder(type) }
}
