import Foundation
import JavaScriptCore

nonisolated extension JSValue {
    func withBytes<Result>(_ body: (UnsafeMutableRawBufferPointer) -> Result) -> Result? {
        guard let reference = jsValueRef, let context = context?.jsGlobalContextRef,
            JSValueGetTypedArrayType(context, reference, nil) != kJSTypedArrayTypeNone,
            let object = JSValueToObject(context, reference, nil),
            let base = JSObjectGetTypedArrayBytesPtr(context, object, nil)
        else { return nil }
        let offset = JSObjectGetTypedArrayByteOffset(context, object, nil)
        let length = JSObjectGetTypedArrayByteLength(context, object, nil)
        return body(UnsafeMutableRawBufferPointer(start: base + offset, count: length))
    }

    var bytes: Data? {
        withBytes { Data($0) }
    }

    var utf8String: String? {
        guard let reference = jsValueRef, let context = context?.jsGlobalContextRef,
            let string = JSValueToStringCopy(context, reference, nil)
        else { return nil }
        defer { JSStringRelease(string) }
        let capacity = JSStringGetMaximumUTF8CStringSize(string)
        return String(unsafeUninitializedCapacity: capacity) { buffer in
            guard let base = buffer.baseAddress else { return 0 }
            let written = base.withMemoryRebound(to: CChar.self, capacity: capacity) {
                JSStringGetUTF8CString(string, $0, capacity)
            }
            return max(0, written - 1)
        }
    }

    func withUTF16<Result>(_ body: (UnsafeBufferPointer<UInt16>) -> Result) -> Result? {
        guard let reference = jsValueRef, let context = context?.jsGlobalContextRef,
            let string = JSValueToStringCopy(context, reference, nil)
        else { return nil }
        defer { JSStringRelease(string) }
        return body(UnsafeBufferPointer(start: JSStringGetCharactersPtr(string), count: JSStringGetLength(string)))
    }

    var isTypedArray: Bool {
        guard let reference = jsValueRef, let context = context?.jsGlobalContextRef else { return false }
        return JSValueGetTypedArrayType(context, reference, nil) != kJSTypedArrayTypeNone
    }
}

nonisolated extension JSContext {
    func string(_ text: CFString) -> JSValue {
        let string = JSStringCreateWithCFString(text)
        defer { JSStringRelease(string) }
        return JSValue(jsValueRef: JSValueMakeString(jsGlobalContextRef, string), in: self)
    }

    func bytes(_ data: Data) -> JSValue {
        bytes(count: data.count) { buffer in data.withUnsafeBytes { buffer.copyMemory(from: $0) } }
    }

    func bytes(count: Int, _ fill: (UnsafeMutableRawBufferPointer) -> Void) -> JSValue {
        guard let object = JSObjectMakeTypedArray(jsGlobalContextRef, kJSTypedArrayTypeUint8Array, count, nil),
            let value = JSValue(jsValueRef: object, in: self)
        else { return JSValue(nullIn: self) }
        if count > 0, let base = JSObjectGetTypedArrayBytesPtr(jsGlobalContextRef, object, nil) {
            fill(UnsafeMutableRawBufferPointer(start: base, count: count))
        }
        return value
    }
}
