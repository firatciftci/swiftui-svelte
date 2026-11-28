import Foundation
import SwiftUI

@MainActor
public struct NativeElement {
    let node: Node
    let runtime: SvelteRuntime

    public var id: Int { node.id }

    public func value(_ name: String) -> JSONValue? {
        node.nativeAttributes[name]
    }

    public func string(_ name: String) -> String? {
        node.nativeAttributes[name]?.string
    }

    public func number(_ name: String) -> Double? {
        node.nativeAttributes[name]?.number
    }

    public func bool(_ name: String) -> Bool {
        node.nativeAttributes[name]?.isTrue ?? false
    }

    public func decode<T: Decodable>(_: T.Type, _ name: String) -> T? {
        try? node.nativeAttributes[name]?.decode(T.self)
    }

    public var children: some View {
        children(excluding: [])
    }

    public func children(excluding names: Set<String>) -> some View {
        ForEach(node.renderedChildren.filter { !names.contains($0.name) }) { NodeView(node: $0) }
    }

    public func slot(_ name: String) -> AnyView? {
        node.attachment(name).map { AnyView(Children(node: $0)) }
    }

    public func send(_ event: String) {
        runtime.dispatch(node.id, event)
    }

    public func send(_ event: String, _ payload: some Encodable) {
        guard let data = try? BridgeJSON.encoder().encode(payload),
            let value = try? JSONDecoder().decode(JSONValue.self, from: data)
        else { return }
        runtime.dispatch(node.id, event, value)
    }
}

@MainActor
public struct NativeComponent {
    public let name: String
    let owned: Set<String>
    let body: @MainActor (NativeElement) -> AnyView

    public init(
        _ name: String,
        attributes: Array<String> = [],
        events: Array<String> = [],
        @ViewBuilder body: @escaping @MainActor (NativeElement) -> some View
    ) {
        self.name = name
        owned = Set(attributes).union(events)
        self.body = { AnyView(body($0)) }
    }
}

struct CustomElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        if let component = runtime.components[node.name] {
            component.body(NativeElement(node: node, runtime: runtime))
        } else {
            Text("Unknown element <\(node.name)>")
                .foregroundStyle(.red)
                .onAppear {
                    runtime.store.diagnostics.report(
                        "There's no element named <\(node.name)>, so it shows as a red \"Unknown element\" label. If <\(node.name)> is a native component, register it with SvelteView(components:).",
                        element: node.name,
                        location: node.location
                    )
                }
        }
    }
}

final class NativeStreamCredit {
    private var available = 0
    private var waiter: CheckedContinuation<Bool, Never>?
    private var isClosed = false

    func take() async -> Bool {
        if isClosed { return false }
        if available > 0 {
            available -= 1
            return true
        }
        return await withCheckedContinuation { waiter = $0 }
    }

    func grant() {
        if let waiter {
            self.waiter = nil
            waiter.resume(returning: true)
        } else {
            available += 1
        }
    }

    func close() {
        isClosed = true
        waiter?.resume(returning: false)
        waiter = nil
    }
}

extension SvelteRuntime {
    func callModule(_ request: NativeRequest) {
        let (id, module, method) = (request.id, request.module, request.method)
        guard let registered = modules[module] else {
            reply(id, NativeFailure(NativeModuleError(code: "unknownModule", message: "There's no native module named \(module).")))
            return
        }
        guard let function = registered.functions[method] else {
            let error = NativeModuleError(code: "unknownFunction", message: "There's no native function \(module).\(method).")
            reply(id, NativeFailure(error))
            return
        }
        let call = NativeCall(json: Data(request.json.utf8), buffers: request.buffers, handles: handles)
        let generation = generation
        let credit = NativeStreamCredit()
        if case .stream = function.body { credits[id] = credit }
        calls[id] = Task {
            let failure: NativeFailure?
            var result: NativePayload?
            do {
                switch function.body {
                case let .value(run):
                    result = try await run(call)
                case let .stream(run):
                    try await run(call) { payload in
                        guard await credit.take(), !Task.isCancelled, generation == self.generation else { return false }
                        self.send("__svelteNativeChunk", id, payload)
                        return true
                    }
                }
                try Task.checkCancellation()
                failure = nil
            } catch {
                failure = NativeFailure(error)
            }
            credit.close()
            guard generation == self.generation, !Task.isCancelled else { return }
            calls[id] = nil
            credits[id] = nil
            if let failure {
                reply(id, failure)
            } else {
                send("__svelteNativeReply", id, result, error: .null)
            }
        }
    }

    func cancelCall(_ id: Int) {
        calls.removeValue(forKey: id)?.cancel()
        credits.removeValue(forKey: id)?.close()
    }

    func pullStream(_ id: Int) {
        credits[id]?.grant()
    }

    func releaseHandle(_ id: Int) {
        handles.release(id)
    }

    func cancelNativeCalls() {
        for task in calls.values { task.cancel() }
        for credit in credits.values { credit.close() }
        calls.removeAll()
        credits.removeAll()
        handles.removeAll()
    }

    private func reply(_ id: Int, _ failure: NativeFailure) {
        let json = (try? BridgeJSON.encoder().encode(failure)).flatMap { String(bytes: $0, encoding: .utf8) }
        send(
            "__svelteNativeReply", id, nil, error: .string(json ?? #"{"code":"native","message":"The native error couldn't be encoded."}"#))
    }

    private func send(_ function: String, _ id: Int, _ payload: NativePayload?, error: JSONValue? = nil) {
        let json = payload.flatMap { String(bytes: $0.json, encoding: .utf8) }
        var arguments: Array<ScriptArgument> = [.json(JSONValue(id))]
        if let error { arguments.append(.json(error)) }
        arguments.append(.json(json.map(JSONValue.string) ?? .null))
        arguments.append(.buffers(payload?.buffers ?? []))
        call(function, arguments)
    }
}
