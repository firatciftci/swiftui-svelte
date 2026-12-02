import Compression
import Foundation
import JavaScriptCore
import Synchronization

nonisolated final class IDNA: Sendable {
    static let shared = IDNA()

    private let function = Mutex<JSValue?>(nil)
    let loads = Atomic<Int>(0)

    func toASCII(_ domain: String) -> String? {
        function.withLock { function in
            if function == nil {
                loads.add(1, ordering: .relaxed)
                function = Self.load()
            }
            guard let result = function?.call(withArguments: [domain]), result.isString else { return nil }
            return result.toString()
        }
    }

    static func install(into context: JSContext) {
        let toASCII: @convention(block) (String) -> JSValue = { domain in
            let context = JSContext.current()
            return shared.toASCII(domain).map { JSValue(object: $0, in: context) } ?? JSValue(nullIn: context)
        }
        context.globalObject.setValue(toASCII, forProperty: "__nativeDomainToASCII")
    }

    private static func load() -> JSValue? {
        guard let url = Bundle.module.url(forResource: "IDNA", withExtension: "bin"),
            let compressed = try? Data(contentsOf: url)
        else { return nil }
        var data = Data()
        do {
            let filter = try OutputFilter(.decompress, using: .zlib) { data.append($0 ?? Data()) }
            try filter.write(compressed)
            try filter.finalize()
        } catch {
            return nil
        }
        guard let context = JSContext() else { return nil }
        context.evaluateScript(String(bytes: data, encoding: .utf8))
        let function = context.objectForKeyedSubscript("domainToASCII")
        return function?.isObject == true ? function : nil
    }
}
