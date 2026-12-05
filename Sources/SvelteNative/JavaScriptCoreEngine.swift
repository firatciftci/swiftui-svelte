import Foundation
import JavaScriptCore

nonisolated final class JavaScriptCoreValue: ScriptValue {
    let value: JSValue

    init(_ value: JSValue) {
        self.value = value
    }

    static func unwrap(_ value: any ScriptValue) -> JSValue {
        (value as? JavaScriptCoreValue)?.value ?? JSValue()
    }

    var isUndefined: Bool { value.isUndefined }
    var isNull: Bool { value.isNull }
    var isObject: Bool { value.isObject }
    var isString: Bool { value.isString }
    var isNumber: Bool { value.isNumber }
    var isBoolean: Bool { value.isBoolean }
    var isTruthy: Bool { value.toBool() }
    var isArray: Bool { value.isArray }

    var isTypedArray: Bool {
        guard let reference = value.jsValueRef, let context = value.context?.jsGlobalContextRef else { return false }
        return JSValueGetTypedArrayType(context, reference, nil) != kJSTypedArrayTypeNone
    }

    var isFunction: Bool {
        guard let reference = value.jsValueRef, let context = value.context?.jsGlobalContextRef,
            let object = JSValueToObject(context, reference, nil)
        else { return false }
        return JSObjectIsFunction(context, object)
    }

    func toString() -> String? {
        guard let reference = value.jsValueRef, let context = value.context?.jsGlobalContextRef,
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

    func toDouble() -> Double {
        value.toDouble()
    }

    func toInt32() -> Int32 {
        value.toInt32()
    }

    func property(_ name: String) -> any ScriptValue {
        JavaScriptCoreValue(value.forProperty(name) ?? JSValue(undefinedIn: value.context))
    }

    func setProperty(_ name: String, _ newValue: any ScriptValue) {
        value.setValue(Self.unwrap(newValue), forProperty: name)
    }

    func element(at index: Int) -> any ScriptValue {
        JavaScriptCoreValue(value.atIndex(index) ?? JSValue(undefinedIn: value.context))
    }

    func call(_ arguments: Array<any ScriptValue>) -> (any ScriptValue)? {
        value.call(withArguments: arguments.map(Self.unwrap)).map(Self.init)
    }

    func invoke(_ method: String, _ arguments: Array<any ScriptValue>) -> (any ScriptValue)? {
        value.invokeMethod(method, withArguments: arguments.map(Self.unwrap)).map(Self.init)
    }

    func withBytes<Result>(_ body: (UnsafeMutableRawBufferPointer) -> Result) -> Result? {
        guard let reference = value.jsValueRef, let context = value.context?.jsGlobalContextRef,
            JSValueGetTypedArrayType(context, reference, nil) != kJSTypedArrayTypeNone,
            let object = JSValueToObject(context, reference, nil),
            let base = JSObjectGetTypedArrayBytesPtr(context, object, nil)
        else { return nil }
        let offset = JSObjectGetTypedArrayByteOffset(context, object, nil)
        let length = JSObjectGetTypedArrayByteLength(context, object, nil)
        return body(UnsafeMutableRawBufferPointer(start: base + offset, count: length))
    }

    func withUTF16<Result>(_ body: (UnsafeBufferPointer<UInt16>) -> Result) -> Result? {
        guard let reference = value.jsValueRef, let context = value.context?.jsGlobalContextRef,
            let string = JSValueToStringCopy(context, reference, nil)
        else { return nil }
        defer { JSStringRelease(string) }
        return body(UnsafeBufferPointer(start: JSStringGetCharactersPtr(string), count: JSStringGetLength(string)))
    }
}

nonisolated final class JavaScriptCoreContext: ScriptContext {
    let context: JSContext

    init?() {
        guard let context = JSContext() else { return nil }
        self.context = context
        #if DEBUG
            context.isInspectable = true
        #endif
        context.name = "Svelte"
    }

    init(context: JSContext) {
        self.context = context
    }

    var exception: (any ScriptValue)? {
        get { context.exception.map(JavaScriptCoreValue.init) }
        set { context.exception = newValue.map(JavaScriptCoreValue.unwrap) }
    }

    var exceptionHandler: ((any ScriptContext, any ScriptValue) -> Void)? {
        didSet {
            context.exceptionHandler = exceptionHandler.map { handler in
                { [weak self] _, exception in
                    if let self, let exception { handler(self, JavaScriptCoreValue(exception)) }
                }
            }
        }
    }

    var global: any ScriptValue {
        JavaScriptCoreValue(context.globalObject)
    }

    func evaluate(_ program: ScriptProgram, url: URL?) -> (any ScriptValue)? {
        switch program {
        case let .source(source):
            return context.evaluateScript(source, withSourceURL: url).map(JavaScriptCoreValue.init)
        case .bytecode:
            context.exception = JSValue(newErrorFromMessage: "JavaScriptCore can't run Hermes bytecode.", in: context)
            return nil
        }
    }

    func string(_ text: String) -> any ScriptValue {
        JavaScriptCoreValue(JSValue(object: text, in: context))
    }

    func number(_ value: Double) -> any ScriptValue {
        JavaScriptCoreValue(JSValue(double: value, in: context))
    }

    func boolean(_ value: Bool) -> any ScriptValue {
        JavaScriptCoreValue(JSValue(bool: value, in: context))
    }

    func null() -> any ScriptValue {
        JavaScriptCoreValue(JSValue(nullIn: context))
    }

    func undefined() -> any ScriptValue {
        JavaScriptCoreValue(JSValue(undefinedIn: context))
    }

    func object() -> any ScriptValue {
        JavaScriptCoreValue(JSValue(newObjectIn: context))
    }

    func array(_ values: Array<any ScriptValue>) -> any ScriptValue {
        let array = JSValue(newArrayIn: context)
        for (index, value) in values.enumerated() {
            array?.setValue(JavaScriptCoreValue.unwrap(value), at: index)
        }
        return JavaScriptCoreValue(array ?? JSValue(nullIn: context))
    }

    func json(_ text: String) -> any ScriptValue {
        let parse = context.objectForKeyedSubscript("JSON")?.objectForKeyedSubscript("parse")
        return JavaScriptCoreValue(parse?.call(withArguments: [text]) ?? JSValue(nullIn: context))
    }

    func bytes(_ data: Data) -> any ScriptValue {
        bytes(count: data.count) { buffer in data.withUnsafeBytes { buffer.copyMemory(from: $0) } }
    }

    func bytes(count: Int, _ fill: (UnsafeMutableRawBufferPointer) -> Void) -> any ScriptValue {
        let global = context.jsGlobalContextRef
        guard let object = JSObjectMakeTypedArray(global, kJSTypedArrayTypeUint8Array, count, nil),
            let value = JSValue(jsValueRef: object, in: context)
        else { return null() }
        if count > 0, let base = JSObjectGetTypedArrayBytesPtr(global, object, nil) {
            fill(UnsafeMutableRawBufferPointer(start: base, count: count))
        }
        return JavaScriptCoreValue(value)
    }

    func error(_ message: String) -> any ScriptValue {
        JavaScriptCoreValue(JSValue(newErrorFromMessage: message, in: context))
    }

    func function(_ body: @escaping ScriptFunction) -> any ScriptValue {
        let block: @convention(block) () -> JSValue = {
            guard let current = JSContext.current() else { return JSValue() }
            let arguments = (JSContext.currentArguments() as? Array<JSValue> ?? []).map(JavaScriptCoreValue.init)
            return JavaScriptCoreValue.unwrap(body(JavaScriptCoreContext(context: current), arguments))
        }
        return JavaScriptCoreValue(JSValue(object: block, in: context))
    }

    func setGlobal(_ name: String, _ value: any ScriptValue) {
        context.globalObject.setValue(JavaScriptCoreValue.unwrap(value), forProperty: name)
    }

    func collectGarbage() {
        GarbageCollector.collect(context.jsGlobalContextRef)
    }

    #if DEBUG
        func observeUnhandledRejections(_ handler: @escaping (any ScriptValue) -> Void) {
            typealias SetCallback = @convention(c) (JSGlobalContextRef, JSObjectRef, UnsafeMutablePointer<JSValueRef?>?) -> Void
            let everyLoadedImage = UnsafeMutableRawPointer(bitPattern: -2)
            guard let symbol = dlsym(everyLoadedImage, "JSGlobalContextSetUnhandledRejectionCallback") else { return }
            let rejected = function { context, arguments in
                handler(arguments.argument(1, in: context))
                return context.undefined()
            }
            guard let global = context.jsGlobalContextRef else { return }
            guard let callback = JSValueToObject(global, JavaScriptCoreValue.unwrap(rejected).jsValueRef, nil) else { return }
            unsafeBitCast(symbol, to: SetCallback.self)(global, callback, nil)
        }
    #endif
}
