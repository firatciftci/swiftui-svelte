#if SVELTE_NATIVE_HERMES
    import Foundation
    import HermesShim

    nonisolated extension String {
        func withSNHBytes<Result>(_ body: (UnsafePointer<CChar>?, Int) -> Result) -> Result {
            var text = self
            return text.withUTF8 { buffer in
                body(UnsafeRawPointer(buffer.baseAddress)?.assumingMemoryBound(to: CChar.self), buffer.count)
            }
        }
    }

    nonisolated final class HermesRuntime {
        let pointer: OpaquePointer
        var exceptionHandler: ((any ScriptContext, any ScriptValue) -> Void)?
        var pendingException: (any ScriptValue)?

        init?() {
            guard let pointer = snh_runtime_create() else { return nil }
            self.pointer = pointer
            snh_runtime_on_error(
                pointer,
                { user, error in
                    guard let user, let error else { return }
                    Unmanaged<HermesRuntime>.fromOpaque(user).takeUnretainedValue().report(error)
                }, Unmanaged.passUnretained(self).toOpaque())
        }

        deinit {
            snh_runtime_destroy(pointer)
        }

        func report(_ exception: OpaquePointer) {
            exceptionHandler?(HermesContext(runtime: self), HermesValue(self, exception))
        }
    }

    nonisolated final class HermesValue: ScriptValue {
        let runtime: HermesRuntime
        let pointer: OpaquePointer

        init(_ runtime: HermesRuntime, _ pointer: OpaquePointer?) {
            guard let pointer else { fatalError("Hermes could not allocate a value") }
            self.runtime = runtime
            self.pointer = pointer
        }

        deinit {
            snh_value_release(pointer)
        }

        static func pointer(_ value: any ScriptValue) -> OpaquePointer? {
            (value as? HermesValue)?.pointer
        }

        private var kind: SNHKind {
            snh_value_kind(pointer)
        }

        var isUndefined: Bool { kind == SNHKindUndefined }
        var isNull: Bool { kind == SNHKindNull }
        var isObject: Bool { kind == SNHKindObject }
        var isString: Bool { kind == SNHKindString }
        var isNumber: Bool { kind == SNHKindNumber }
        var isBoolean: Bool { kind == SNHKindBoolean }

        var isTruthy: Bool {
            snh_value_truthy(runtime.pointer, pointer)
        }

        var isArray: Bool {
            snh_value_is_array(runtime.pointer, pointer)
        }

        var isTypedArray: Bool {
            snh_value_is_typed_array(runtime.pointer, pointer)
        }

        var isFunction: Bool {
            snh_value_is_function(runtime.pointer, pointer)
        }

        func toString() -> String? {
            var length = 0
            var exception: OpaquePointer?
            guard let text = snh_value_string(runtime.pointer, pointer, &length, &exception) else {
                if let exception { snh_value_release(exception) }
                return nil
            }
            defer { free(text) }
            return String(validating: UnsafeRawBufferPointer(start: text, count: length), as: UTF8.self)
        }

        func toDouble() -> Double {
            snh_value_number(runtime.pointer, pointer)
        }

        func toInt32() -> Int32 {
            snh_value_int32(runtime.pointer, pointer)
        }

        func property(_ name: String) -> any ScriptValue {
            var exception: OpaquePointer?
            let value = name.withSNHBytes { snh_get(runtime.pointer, pointer, $0, $1, &exception) }
            return result(value, exception)
        }

        func setProperty(_ name: String, _ value: any ScriptValue) {
            var exception: OpaquePointer?
            _ = name.withSNHBytes { snh_set(runtime.pointer, pointer, $0, $1, Self.pointer(value), &exception) }
            if let exception { runtime.report(exception) }
        }

        func element(at index: Int) -> any ScriptValue {
            var exception: OpaquePointer?
            let value = snh_get_index(runtime.pointer, pointer, index, &exception)
            return result(value, exception)
        }

        func call(_ arguments: Array<any ScriptValue>) -> (any ScriptValue)? {
            let pointers: Array<OpaquePointer?> = arguments.map { Self.pointer($0) }
            var exception: OpaquePointer?
            let value = pointers.withUnsafeBufferPointer { buffer in
                snh_call(runtime.pointer, pointer, nil, buffer.count, buffer.baseAddress, &exception)
            }
            return optional(value, exception)
        }

        func invoke(_ method: String, _ arguments: Array<any ScriptValue>) -> (any ScriptValue)? {
            let pointers: Array<OpaquePointer?> = arguments.map { Self.pointer($0) }
            var exception: OpaquePointer?
            let value = method.withSNHBytes { name, length in
                pointers.withUnsafeBufferPointer { buffer in
                    snh_invoke(runtime.pointer, pointer, name, length, buffer.count, buffer.baseAddress, &exception)
                }
            }
            return optional(value, exception)
        }

        func withBytes<Result>(_ body: (UnsafeMutableRawBufferPointer) -> Result) -> Result? {
            var data: UnsafeMutablePointer<UInt8>?
            var length = 0
            guard snh_value_bytes(runtime.pointer, pointer, &data, &length) else { return nil }
            return body(UnsafeMutableRawBufferPointer(start: data, count: length))
        }

        func withUTF16<Result>(_ body: (UnsafeBufferPointer<UInt16>) -> Result) -> Result? {
            var length = 0
            var exception: OpaquePointer?
            guard let units = snh_value_utf16(runtime.pointer, pointer, &length, &exception) else {
                if let exception { snh_value_release(exception) }
                return nil
            }
            defer { free(units) }
            return body(UnsafeBufferPointer(start: units, count: length))
        }

        private func result(_ value: OpaquePointer?, _ exception: OpaquePointer?) -> any ScriptValue {
            if let value { return HermesValue(runtime, value) }
            if let exception { runtime.report(exception) }
            return HermesValue(runtime, snh_undefined())
        }

        private func optional(_ value: OpaquePointer?, _ exception: OpaquePointer?) -> (any ScriptValue)? {
            if let value { return HermesValue(runtime, value) }
            if let exception { runtime.report(exception) }
            return nil
        }
    }

    nonisolated final class HermesHostFunction {
        unowned let runtime: HermesRuntime
        let body: ScriptFunction

        init(runtime: HermesRuntime, body: @escaping ScriptFunction) {
            self.runtime = runtime
            self.body = body
        }
    }

    nonisolated final class HermesContext: ScriptContext {
        let runtime: HermesRuntime

        init(runtime: HermesRuntime) {
            self.runtime = runtime
        }

        var exception: (any ScriptValue)? {
            get { runtime.pendingException }
            set { runtime.pendingException = newValue }
        }

        var exceptionHandler: ((any ScriptContext, any ScriptValue) -> Void)? {
            get { runtime.exceptionHandler }
            set { runtime.exceptionHandler = newValue }
        }

        var global: any ScriptValue {
            HermesValue(runtime, snh_global(runtime.pointer))
        }

        func evaluate(_ program: ScriptProgram, url: URL?) -> (any ScriptValue)? {
            var exception: OpaquePointer?
            let name = url?.absoluteString ?? ""
            let value: OpaquePointer? = name.withSNHBytes { name, _ in
                switch program {
                case let .source(source):
                    source.withSNHBytes { snh_evaluate(runtime.pointer, $0, $1, name, &exception) }
                case let .bytecode(data):
                    data.withUnsafeBytes { bytes in
                        snh_evaluate_bytecode(runtime.pointer, bytes.bindMemory(to: UInt8.self).baseAddress, bytes.count, name, &exception)
                    }
                }
            }
            if let value { return HermesValue(runtime, value) }
            if let exception { runtime.report(exception) }
            return nil
        }

        func string(_ text: String) -> any ScriptValue {
            text.withSNHBytes { HermesValue(runtime, snh_string(runtime.pointer, $0, $1)) }
        }

        func number(_ value: Double) -> any ScriptValue {
            HermesValue(runtime, snh_number(value))
        }

        func boolean(_ value: Bool) -> any ScriptValue {
            HermesValue(runtime, snh_boolean(runtime.pointer, value))
        }

        func null() -> any ScriptValue {
            HermesValue(runtime, snh_null())
        }

        func undefined() -> any ScriptValue {
            HermesValue(runtime, snh_undefined())
        }

        func object() -> any ScriptValue {
            HermesValue(runtime, snh_object(runtime.pointer))
        }

        func array(_ values: Array<any ScriptValue>) -> any ScriptValue {
            let pointers: Array<OpaquePointer?> = values.map { HermesValue.pointer($0) }
            return pointers.withUnsafeBufferPointer { buffer in
                HermesValue(runtime, snh_array(runtime.pointer, buffer.count, buffer.baseAddress))
            }
        }

        func json(_ text: String) -> any ScriptValue {
            global.property("JSON").invoke("parse", [string(text)]) ?? null()
        }

        func bytes(_ data: Data) -> any ScriptValue {
            data.withUnsafeBytes { buffer in
                HermesValue(runtime, snh_bytes(runtime.pointer, buffer.bindMemory(to: UInt8.self).baseAddress, buffer.count))
            }
        }

        func bytes(count: Int, _ fill: (UnsafeMutableRawBufferPointer) -> Void) -> any ScriptValue {
            var storage = [UInt8](repeating: 0, count: count)
            storage.withUnsafeMutableBytes(fill)
            return bytes(Data(storage))
        }

        func error(_ message: String) -> any ScriptValue {
            message.withSNHBytes { HermesValue(runtime, snh_error(runtime.pointer, $0, $1)) }
        }

        func function(_ body: @escaping ScriptFunction) -> any ScriptValue {
            let host = HermesHostFunction(runtime: runtime, body: body)
            let user = Unmanaged.passRetained(host).toOpaque()
            let callback: SNHHostCallback = { user, argc, argv, result, exception in
                guard let user else { return }
                let host = Unmanaged<HermesHostFunction>.fromOpaque(user).takeUnretainedValue()
                let runtime = host.runtime
                var arguments: Array<any ScriptValue> = []
                arguments.reserveCapacity(argc)
                for index in 0..<argc {
                    guard let argument = argv?[index] else { continue }
                    arguments.append(HermesValue(runtime, snh_value_copy(runtime.pointer, argument)))
                }
                let returned = host.body(HermesContext(runtime: runtime), arguments)
                if let pending = runtime.pendingException {
                    runtime.pendingException = nil
                    exception?.pointee = snh_value_copy(runtime.pointer, HermesValue.pointer(pending))
                } else {
                    result?.pointee = snh_value_copy(runtime.pointer, HermesValue.pointer(returned))
                }
            }
            let finalizer: SNHFinalizer = { user in
                guard let user else { return }
                Unmanaged<HermesHostFunction>.fromOpaque(user).release()
            }
            return HermesValue(runtime, snh_function(runtime.pointer, callback, user, finalizer))
        }

        func setGlobal(_ name: String, _ value: any ScriptValue) {
            global.setProperty(name, value)
        }

        func collectGarbage() {
            snh_runtime_collect_garbage(runtime.pointer)
        }

        #if DEBUG
            func observeUnhandledRejections(_ handler: @escaping (any ScriptValue) -> Void) {
                let internals = global.property("HermesInternal")
                guard internals.isObject, internals.property("enablePromiseRejectionTracker").isFunction else { return }
                let options = object()
                options.setProperty("allRejections", boolean(true))
                options.setProperty(
                    "onUnhandled",
                    function { context, arguments in
                        handler(arguments.argument(1, in: context))
                        return context.undefined()
                    })
                _ = internals.invoke("enablePromiseRejectionTracker", [options])
            }
        #endif
    }
#endif
