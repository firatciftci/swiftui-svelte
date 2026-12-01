import Foundation
import Synchronization

nonisolated public struct NativeModule: Sendable {
    public let name: String
    let functions: [String: Function]
    let events: Set<String>

    public init(_ name: String, @NativeModuleBuilder _ members: () -> Array<NativeModuleMember>) {
        self.name = name
        var functions: [String: Function] = [:]
        var events: Set<String> = []
        for member in members() {
            switch member {
            case let .function(function): functions[function.name] = function
            case let .event(name): events.insert(name)
            }
        }
        self.functions = functions
        self.events = events
    }

    var manifest: [String: String] {
        functions.mapValues {
            switch $0.body {
            case .value: "value"
            case .stream: "stream"
            }
        }
    }
}

nonisolated public enum NativeModuleMember: Sendable {
    case function(Function)
    case event(String)
}

@resultBuilder
nonisolated public enum NativeModuleBuilder: Sendable {
    public static func buildExpression(_ function: Function) -> Array<NativeModuleMember> {
        [.function(function)]
    }

    public static func buildExpression(_ event: Event) -> Array<NativeModuleMember> {
        [.event(event.name)]
    }

    public static func buildBlock(_ members: Array<NativeModuleMember>...) -> Array<NativeModuleMember> {
        members.flatMap(\.self)
    }

    public static func buildOptional(_ members: Array<NativeModuleMember>?) -> Array<NativeModuleMember> {
        members ?? []
    }

    public static func buildEither(first members: Array<NativeModuleMember>) -> Array<NativeModuleMember> {
        members
    }

    public static func buildEither(second members: Array<NativeModuleMember>) -> Array<NativeModuleMember> {
        members
    }

    public static func buildArray(_ members: Array<Array<NativeModuleMember>>) -> Array<NativeModuleMember> {
        members.flatMap(\.self)
    }

    public static func buildLimitedAvailability(_ members: Array<NativeModuleMember>) -> Array<NativeModuleMember> {
        members
    }
}

nonisolated public struct Event: Sendable {
    let name: String

    public init(_ name: String) {
        self.name = name
    }

    public init<Payload: Encodable>(_ name: String, of _: Payload.Type) {
        self.name = name
    }
}

nonisolated public struct Function: Sendable {
    enum Body: Sendable {
        case value(@MainActor (NativeCall) async throws -> NativePayload?)
        case stream(@MainActor (NativeCall, @MainActor (NativePayload) async -> Bool) async throws -> Void)
    }

    let name: String
    let body: Body

    public init<each Argument: Decodable, Result: Encodable, Failure: Error>(
        _ name: String, _ body: @escaping @MainActor (repeat each Argument) async throws(Failure) -> Result
    ) {
        self.name = name
        self.body = .value { call in
            let arguments = try call.decode(Arguments<repeat each Argument>.self)
            return try call.encode(try await body(repeat each arguments.values))
        }
    }

    public init<each Argument: Decodable, Failure: Error>(
        _ name: String, _ body: @escaping @MainActor (repeat each Argument) async throws(Failure) -> Void
    ) {
        self.name = name
        self.body = .value { call in
            let arguments = try call.decode(Arguments<repeat each Argument>.self)
            try await body(repeat each arguments.values)
            return nil
        }
    }

    public init<each Argument: Decodable, Sequence: AsyncSequence, Failure: Error>(
        _ name: String, _ body: @escaping @MainActor (repeat each Argument) async throws(Failure) -> Sequence
    ) where Sequence.Element: Encodable {
        self.name = name
        self.body = .stream { call, send in
            let arguments = try call.decode(Arguments<repeat each Argument>.self)
            for try await element in try await body(repeat each arguments.values) {
                guard await send(try call.encode(element)) else { return }
            }
        }
    }
}

nonisolated public protocol NativeError: Error {
    var code: String { get }
    var message: String { get }
    var details: JSONValue? { get }
}

nonisolated extension NativeError {
    public var code: String {
        if let label = Mirror(reflecting: self).children.first?.label { return label }
        let description = String(describing: self)
        return String(description.prefix { $0 != "(" })
    }

    public var message: String {
        (self as? any LocalizedError)?.errorDescription ?? "The native call failed with \(code)."
    }

    public var details: JSONValue? {
        guard let payload = Mirror(reflecting: self).children.first?.value else { return nil }
        let fields = Mirror(reflecting: payload)
        guard fields.displayStyle == .tuple else { return NativeFailure.json(payload) }
        let values = fields.children.map { NativeFailure.json($0.value) ?? .null }
        let labels = fields.children.map { $0.label.flatMap { $0.hasPrefix(".") ? nil : $0 } }
        guard labels.allSatisfy({ $0 != nil }) else { return .array(values) }
        return .object(Dictionary(uniqueKeysWithValues: zip(labels.compactMap(\.self), values)))
    }
}

nonisolated public struct NativeModuleError: NativeError, Equatable, Sendable {
    public let code: String
    public let message: String
    public let details: JSONValue?

    public init(code: String, message: String, details: JSONValue? = nil) {
        self.code = code
        self.message = message
        self.details = details
    }
}

struct NativeFailure: Encodable {
    let code: String
    let message: String
    let details: JSONValue?

    init(_ error: any Error) {
        switch error {
        case let error as any NativeError:
            code = error.code
            message = error.message
            details = error.details
        case is CancellationError:
            code = "aborted"
            message = "The native call was canceled."
            details = nil
        default:
            code = "native"
            message = error.localizedDescription
            details = nil
        }
    }

    nonisolated static func json(_ value: Any) -> JSONValue? {
        guard let value = value as? any Encodable, let data = try? BridgeJSON.encoder().encode(value) else { return nil }
        return try? JSONDecoder().decode(JSONValue.self, from: data)
    }
}

public struct NativeHandle<Object: AnyObject>: Codable {
    public let object: Object

    public init(_ object: Object) {
        self.object = object
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: NativeKeys.self)
        let id = try container.decode(Int.self, forKey: .handle)
        guard let object = NativeCall.context(of: decoder)?.handles.object(id) as? Object else {
            throw NativeModuleError(
                code: "invalidHandle",
                message: "The handle \(id) isn't a live \(Object.self). It was released, or it belongs to an earlier load.")
        }
        self.object = object
    }

    public func encode(to encoder: any Encoder) throws {
        guard let handles = NativeCall.context(of: encoder)?.handles else {
            throw EncodingError.invalidValue(
                object, .init(codingPath: encoder.codingPath, debugDescription: "A handle can only be returned to JavaScript."))
        }
        var container = encoder.container(keyedBy: NativeKeys.self)
        try container.encode(handles.add(object), forKey: .handle)
        try container.encode(String(describing: Object.self), forKey: .type)
    }
}

nonisolated enum NativeKeys: String, CodingKey {
    case bytes = "$bytes"
    case handle = "$handle"
    case type = "$type"
}

final class NativeHandles {
    private var objects: [Int: AnyObject] = [:]
    private var next = 1

    func add(_ object: AnyObject) -> Int {
        let id = next
        next += 1
        objects[id] = object
        return id
    }

    func object(_ id: Int) -> AnyObject? {
        objects[id]
    }

    func release(_ id: Int) {
        objects.removeValue(forKey: id)
    }

    func removeAll() {
        objects.removeAll()
    }
}

nonisolated struct NativePayload: Sendable {
    let json: Data
    let buffers: Array<Data>
}

nonisolated final class NativeCall: Sendable {
    final class Context: Sendable {
        let handles: NativeHandles
        let incoming: Array<Data>
        let outgoing = Mutex<Array<Data>>([])

        init(handles: NativeHandles, incoming: Array<Data>) {
            self.handles = handles
            self.incoming = incoming
        }
    }

    private static let key = CodingUserInfoKey(rawValue: "sveltenative.native")

    let json: Data
    let context: Context

    init(json: Data, buffers: Array<Data>, handles: NativeHandles) {
        self.json = json
        context = Context(handles: handles, incoming: buffers)
    }

    static func context(of decoder: any Decoder) -> Context? {
        key.flatMap { decoder.userInfo[$0] as? Context }
    }

    static func context(of encoder: any Encoder) -> Context? {
        key.flatMap { encoder.userInfo[$0] as? Context }
    }

    func decode<T: Decodable>(_ type: T.Type) throws -> T {
        let decoder = BridgeJSON.decoder()
        if let key = Self.key { decoder.userInfo[key] = context }
        decoder.dataDecodingStrategy = .custom { decoder in
            if let text = try? decoder.singleValueContainer().decode(String.self), let data = Data(base64Encoded: text) {
                return data
            }
            let index = try decoder.container(keyedBy: NativeKeys.self).decode(Int.self, forKey: .bytes)
            guard let context = Self.context(of: decoder), context.incoming.indices.contains(index) else {
                throw DecodingError.dataCorrupted(
                    .init(codingPath: decoder.codingPath, debugDescription: "There's no byte buffer \(index)."))
            }
            return context.incoming[index]
        }
        do {
            return try decoder.decode(type, from: json)
        } catch let error as any NativeError {
            throw error
        } catch {
            throw NativeModuleError(code: "invalidArguments", message: Self.describe(error))
        }
    }

    func encode(_ value: some Encodable) throws -> NativePayload {
        let encoder = BridgeJSON.encoder()
        if let key = Self.key { encoder.userInfo[key] = context }
        encoder.dataEncodingStrategy = .custom { data, encoder in
            guard let context = Self.context(of: encoder) else { return }
            let index = context.outgoing.withLock { buffers in
                buffers.append(data)
                return buffers.count - 1
            }
            var container = encoder.container(keyedBy: NativeKeys.self)
            try container.encode(index, forKey: .bytes)
        }
        let json = try encoder.encode(value)
        let buffers = context.outgoing.withLock { buffers in
            defer { buffers = [] }
            return buffers
        }
        return NativePayload(json: json, buffers: buffers)
    }

    private static func describe(_ error: any Error) -> String {
        switch error {
        case let DecodingError.typeMismatch(type, context), let DecodingError.valueNotFound(type, context):
            "Expected \(type) at \(path(context.codingPath)): \(context.debugDescription)"
        case let DecodingError.keyNotFound(key, context):
            "Missing \(key.stringValue) at \(path(context.codingPath))"
        case let DecodingError.dataCorrupted(context):
            context.debugDescription
        default:
            error.localizedDescription
        }
    }

    private static func path(_ keys: Array<any CodingKey>) -> String {
        let path = keys.map { $0.intValue.map { "argument \($0 + 1)" } ?? $0.stringValue }.joined(separator: ".")
        return path.isEmpty ? "the arguments" : path
    }
}

nonisolated private struct Arguments<each Argument: Decodable>: Decodable {
    let values: (repeat each Argument)

    init(from decoder: any Decoder) throws {
        var container = try decoder.unkeyedContainer()
        values = (repeat try Self.next((each Argument).self, in: &container))
    }

    private static func next<T: Decodable>(_ type: T.Type, in container: inout any UnkeyedDecodingContainer) throws -> T {
        if container.isAtEnd, let missing = try? BridgeJSON.decoder().decode(T.self, from: Data("null".utf8)) { return missing }
        return try container.decode(type)
    }
}
