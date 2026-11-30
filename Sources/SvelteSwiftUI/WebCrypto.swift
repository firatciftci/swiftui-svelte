import Foundation
import JavaScriptCore

nonisolated struct WebCryptoJob: Sendable {
    let method: String
    let arguments: Array<JSONValue>
    let inputs: CryptoInputs

    init(json: String, buffers: Array<Data>, materials: Array<Data>) throws {
        guard let request = try? BridgeJSON.decoder().decode(JSONValue.self, from: Data(json.utf8)),
            case let .object(members) = request, let method = members["method"]?.string,
            case let .array(arguments) = members["args"], case let .array(descriptors) = members["keys"],
            descriptors.count == materials.count
        else { throw CryptoFailure.type("The crypto.subtle request is malformed.") }
        self.method = method
        self.arguments = arguments
        let keys = try zip(descriptors, materials).map { try WebKey(descriptor: $0, material: $1) }
        inputs = CryptoInputs(buffers: buffers, keys: keys)
    }

    func run() -> Result<CryptoResult, CryptoFailure> {
        do {
            return .success(try WebCryptoOperations.perform(method, arguments, inputs: inputs))
        } catch let failure as CryptoFailure {
            return .failure(failure)
        } catch {
            return .failure(.operation(error.localizedDescription))
        }
    }
}

nonisolated final class WebCrypto {
    weak var engine: ScriptEngine?
    private var pending: [Int: JSValue] = [:]
    private var nextID = 0
    private let queue = DispatchQueue(label: "SvelteSwiftUI.WebCrypto", qos: .userInitiated, attributes: .concurrent)

    func install(into context: JSContext) {
        let subtle: @convention(block) (String, JSValue, JSValue, JSValue) -> Void = { [weak self] request, buffers, materials, done in
            self?.start(request, buffers: Self.bytes(buffers), materials: Self.bytes(materials), done: done)
        }
        context.globalObject.setValue(subtle, forProperty: "__nativeSubtle")
    }

    func reset() {
        pending = [:]
    }

    private static func bytes(_ array: JSValue) -> Array<Data> {
        let count = Int(array.forProperty("length")?.toInt32() ?? 0)
        return (0..<count).map { array.atIndex($0)?.bytes ?? Data() }
    }

    private func start(_ request: String, buffers: Array<Data>, materials: Array<Data>, done: JSValue) {
        nextID += 1
        let id = nextID
        pending[id] = done
        let job: WebCryptoJob
        do {
            job = try WebCryptoJob(json: request, buffers: buffers, materials: materials)
        } catch {
            finish(id, .failure(error as? CryptoFailure ?? .type("The crypto.subtle request is malformed.")))
            return
        }
        let engine = engine
        queue.async {
            let outcome = job.run()
            engine?.async { $0.crypto.finish(id, outcome) }
        }
    }

    private func finish(_ id: Int, _ outcome: Result<CryptoResult, CryptoFailure>) {
        guard let done = pending.removeValue(forKey: id), let context = done.context else { return }
        let encoder = BridgeJSON.encoder()
        switch outcome {
        case let .success(result):
            let (value, outputs) = result.encoded()
            let json = (try? encoder.encode(value)).flatMap { String(data: $0, encoding: .utf8) } ?? "null"
            done.call(withArguments: [NSNull(), json, outputs.map { context.bytes($0) }])
        case let .failure(failure):
            let error: JSONValue = ["name": .string(failure.name), "message": .string(failure.message)]
            let json = (try? encoder.encode(error)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
            done.call(withArguments: [json, NSNull(), Array<JSValue>()])
        }
    }
}
