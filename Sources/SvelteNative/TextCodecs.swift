import Foundation
import JavaScriptCore

nonisolated enum TextCodec {
    private static let whitespace = Array("\t\n\u{C}\r ".utf8)

    private static func bytes(_ input: UnsafeBufferPointer<UInt16>, as encoding: CFStringBuiltInEncodings) -> Data? {
        guard let base = input.baseAddress, !input.isEmpty else { return Data() }
        guard let text = CFStringCreateWithCharactersNoCopy(nil, base, input.count, kCFAllocatorNull) else { return nil }
        var data = Data(count: input.count)
        let converted = data.withUnsafeMutableBytes { buffer in
            CFStringGetBytes(
                text, CFRange(location: 0, length: input.count), encoding.rawValue, 0, false,
                buffer.bindMemory(to: UInt8.self).baseAddress, input.count, nil)
        }
        return converted == input.count ? data : nil
    }

    private static func string(_ bytes: UnsafeRawBufferPointer, as encoding: CFStringBuiltInEncodings) -> CFString? {
        CFStringCreateWithBytes(nil, bytes.bindMemory(to: UInt8.self).baseAddress, bytes.count, encoding.rawValue, false)
    }

    private static func string(utf8: UnsafeRawBufferPointer) -> CFString? {
        guard utf8.starts(with: [0xEF, 0xBB, 0xBF]), let rest = string(utf8: UnsafeRawBufferPointer(rebasing: utf8.dropFirst(3))),
            let text = CFStringCreateMutable(nil, 0)
        else { return string(utf8, as: .UTF8) }
        CFStringAppendCharacters(text, [0xFEFF], 1)
        CFStringAppend(text, rest)
        return text
    }

    private static func contains(_ data: Data, _ byte: UInt8) -> Bool {
        data.withUnsafeBytes { memchr($0.baseAddress, Int32(byte), $0.count) != nil }
    }

    static func atob(_ input: UnsafeBufferPointer<UInt16>) -> CFString? {
        guard var data = bytes(input, as: .ASCII) else { return nil }
        if whitespace.contains(where: { contains(data, $0) }) { data.removeAll(where: whitespace.contains) }
        if data.count.isMultiple(of: 4), data.last == UInt8(ascii: "=") {
            data.removeLast(data.dropLast().last == UInt8(ascii: "=") ? 2 : 1)
        }
        let remainder = data.count % 4
        guard remainder != 1, !contains(data, UInt8(ascii: "=")) else { return nil }
        if remainder != 0 { data.append(contentsOf: repeatElement(UInt8(ascii: "="), count: 4 - remainder)) }
        return Data(base64Encoded: data).flatMap { decoded in decoded.withUnsafeBytes { string($0, as: .isoLatin1) } }
    }

    static func btoa(_ input: UnsafeBufferPointer<UInt16>) -> CFString? {
        bytes(input, as: .isoLatin1).flatMap { latin1 in latin1.base64EncodedData().withUnsafeBytes { string($0, as: .ASCII) } }
    }

    private static func base64(
        _ convert: @escaping (UnsafeBufferPointer<UInt16>) -> CFString?
    ) -> @convention(block) (JSValue) -> JSValue {
        { value in
            guard let text = value.withUTF16(convert).flatMap(\.self) else { return JSValue(nullIn: value.context) }
            return value.context.string(text)
        }
    }

    static func install(into context: JSContext) {
        let textDecoder: @convention(block) (String, Bool) -> JSValue = { label, isFatal in
            let context = JSContext.current()
            guard let context, let decoder = NativeTextDecoder(label: label, isFatal: isFatal),
                let object = JSValue(newObjectIn: context)
            else { return JSValue(nullIn: context) }
            let decode: @convention(block) (JSValue, Bool) -> JSValue = { bytes, isStream in
                let text =
                    bytes.withBytes { decoder.decode(UnsafeRawBufferPointer($0), isStream: isStream) }
                    ?? decoder.decode(UnsafeRawBufferPointer(start: nil, count: 0), isStream: isStream)
                guard var text else { return JSValue(nullIn: bytes.context) }
                return text.withUTF8 { utf8 in
                    string(utf8: UnsafeRawBufferPointer(utf8)).map(bytes.context.string) ?? JSValue(nullIn: bytes.context)
                }
            }
            object.setValue(decoder.encoding, forProperty: "encoding")
            object.setValue(decode, forProperty: "decode")
            return object
        }
        let encodeUTF8: @convention(block) (JSValue) -> JSValue = { value in
            var text = value.withUTF16 { String(decoding: $0, as: UTF16.self) } ?? ""
            return text.withUTF8 { utf8 in
                value.context.bytes(count: utf8.count) { $0.copyMemory(from: UnsafeRawBufferPointer(utf8)) }
            }
        }
        let globals: [String: Any] = [
            "__nativeTextDecoder": textDecoder,
            "__nativeUTF8Encode": encodeUTF8,
            "__nativeAtob": base64(atob),
            "__nativeBtoa": base64(btoa),
        ]
        for (name, value) in globals { context.globalObject.setValue(value, forProperty: name) }
    }
}
