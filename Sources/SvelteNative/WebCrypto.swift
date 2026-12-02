import Foundation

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
    private var pending: [Int: (done: any ScriptValue, context: any ScriptContext)] = [:]
    private var nextID = 0
    private let queue = DispatchQueue(label: "SvelteNative.WebCrypto", qos: .userInitiated, attributes: .concurrent)

    func install(into context: any ScriptContext) {
        let subtle = context.function { [weak self] context, arguments in
            self?.start(
                arguments.argument(0, in: context).toString() ?? "", buffers: Self.bytes(arguments.argument(1, in: context)),
                materials: Self.bytes(arguments.argument(2, in: context)), done: arguments.argument(3, in: context),
                context: context)
            return context.undefined()
        }
        context.setGlobal("__nativeSubtle", subtle)
    }

    func reset() {
        pending = [:]
    }

    private static func bytes(_ array: any ScriptValue) -> Array<Data> {
        let count = Int(array.property("length").toInt32())
        return (0..<count).map { array.element(at: $0).bytes ?? Data() }
    }

    private func start(
        _ request: String, buffers: Array<Data>, materials: Array<Data>, done: any ScriptValue, context: any ScriptContext
    ) {
        nextID += 1
        let id = nextID
        pending[id] = (done, context)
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
        guard let entry = pending.removeValue(forKey: id) else { return }
        let done = entry.done
        let context = entry.context
        let encoder = BridgeJSON.encoder()
        switch outcome {
        case let .success(result):
            let (value, outputs) = result.encoded()
            let json = (try? encoder.encode(value)).flatMap { String(data: $0, encoding: .utf8) } ?? "null"
            _ = done.call([context.null(), context.string(json), context.array(outputs.map(context.bytes))])
        case let .failure(failure):
            let error: JSONValue = ["name": .string(failure.name), "message": .string(failure.message)]
            let json = (try? encoder.encode(error)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
            _ = done.call([context.string(json), context.null(), context.array([])])
        }
    }
}
