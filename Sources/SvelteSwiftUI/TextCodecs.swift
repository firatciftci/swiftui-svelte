import Foundation
import JavaScriptCore

nonisolated enum TextCodec {
    private static let whitespace = CharacterSet(charactersIn: "\t\n\u{C}\r ")

    private static func contains(_ text: inout String, _ byte: UInt8) -> Bool {
        text.withUTF8 { memchr($0.baseAddress, Int32(byte), $0.count) != nil }
    }

    static func atob(_ input: UnsafeBufferPointer<UInt16>) -> String? {
        var text = String(decoding: input, as: UTF16.self)
        if Array("\t\n\u{C}\r ".utf8).contains(where: { contains(&text, $0) }) {
            text = text.components(separatedBy: whitespace).joined()
        }
        if text.utf8.count.isMultiple(of: 4), text.hasSuffix("=") {
            text.removeLast(text.hasSuffix("==") ? 2 : 1)
        }
        let remainder = text.utf8.count % 4
        guard remainder != 1, !contains(&text, UInt8(ascii: "=")) else { return nil }
        if remainder != 0 { text += String(repeating: "=", count: 4 - remainder) }
        return Data(base64Encoded: text).flatMap { String(data: $0, encoding: .isoLatin1) }
    }

    static func btoa(_ input: UnsafeBufferPointer<UInt16>) -> String? {
        String(decoding: input, as: UTF16.self).data(using: .isoLatin1)?.base64EncodedString()
    }

    private static func base64(
        _ convert: @escaping (UnsafeBufferPointer<UInt16>) -> String?
    ) -> @convention(block) (JSValue) -> JSValue {
        { value in
            guard let text = value.withUTF16(convert).flatMap(\.self) else { return JSValue(nullIn: value.context) }
            return JSValue(object: text, in: value.context)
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
                return text.map { JSValue(object: $0, in: bytes.context) } ?? JSValue(nullIn: bytes.context)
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
