import CryptoKit
import Foundation

@MainActor final class LoadedBundle {
    let source: URL
    var program: URL
    var version: String?

    init(source: URL) {
        self.source = source
        program = source
    }

    func isUpdated() async -> Bool {
        guard let version else { return false }
        let latest = await BundleLoader.version(of: program, after: version)
        return latest != nil && latest != version
    }
}

nonisolated enum BundleLoader {
    struct Bundle: Sendable {
        let program: ScriptProgram
        let origin: URL
        let map: Data?
        var bytecodeMap: Data?
        let version: String?
    }

    struct Failure: Error {
        let message: String
    }

    private static let unreachable: Set<URLError.Code> = [
        .cannotConnectToHost, .cannotFindHost, .timedOut, .networkConnectionLost, .notConnectedToInternet,
    ]

    static func bytecodeURL(for source: URL) -> URL {
        source.deletingPathExtension().appendingPathExtension("hbc")
    }

    static func load(_ source: URL, engine: JavaScriptEngine) -> Result<Bundle, Failure> {
        guard source.isFileURL else {
            return .failure(
                Failure(
                    message:
                        "Couldn't load \(source.absoluteString): a bundle source must be a file in the app. Load a bundle from a server with .devServer, which only debug builds have."
                ))
        }
        let map = try? Data(contentsOf: source.appendingPathExtension("map"))
        if engine == .hermes, let data = try? Data(contentsOf: bytecodeURL(for: source)) {
            return .success(
                Bundle(
                    program: .bytecode(data), origin: bytecodeURL(for: source), map: map,
                    bytecodeMap: try? Data(contentsOf: bytecodeURL(for: source).appendingPathExtension("map")),
                    version: fileVersion(of: bytecodeURL(for: source))))
        }
        guard let script = try? String(contentsOf: source, encoding: .utf8) else {
            return .failure(Failure(message: "Couldn't load \(source.path(percentEncoded: false))."))
        }
        return .success(Bundle(program: .source(script), origin: source, map: map, version: fileVersion(of: source)))
    }

    static let devServerHint = " Check that the dev server is running, with npm run dev, then tap Reload."

    static func download(_ source: URL, engine: JavaScriptEngine, hint: String = devServerHint) async -> Result<Bundle, Failure> {
        do {
            let map = try? await fetch(source.appendingPathExtension("map"))
            let bundleMap = map?.1.statusCode == 200 ? map?.0 : nil
            if engine == .hermes, let bytecode = try? await fetch(bytecodeURL(for: source)), bytecode.1.statusCode == 200 {
                let bytecodeMap = try? await fetch(bytecodeURL(for: source).appendingPathExtension("map"))
                return .success(
                    Bundle(
                        program: .bytecode(bytecode.0), origin: bytecodeURL(for: source), map: bundleMap,
                        bytecodeMap: bytecodeMap?.1.statusCode == 200 ? bytecodeMap?.0 : nil,
                        version: version(of: bytecode.1, body: bytecode.0)))
            }
            let (data, response) = try await fetch(source)
            guard response.statusCode == 200 else {
                return .failure(Failure(message: "Couldn't load \(source.absoluteString): the server answered \(response.statusCode)."))
            }
            guard let script = String(bytes: data, encoding: .utf8) else {
                return .failure(Failure(message: "Couldn't load \(source.absoluteString): it isn't UTF-8 text."))
            }
            return .success(
                Bundle(program: .source(script), origin: source, map: bundleMap, version: version(of: response, body: data)))
        } catch {
            let suffix = unreachable.contains((error as? URLError)?.code ?? .unknown) ? hint : ""
            return .failure(Failure(message: "Couldn't load \(source.absoluteString): \(error.localizedDescription)\(suffix)"))
        }
    }

    static func version(of source: URL, after previous: String?) async -> String? {
        guard !source.isFileURL else { return fileVersion(of: source) }
        guard let (data, response) = try? await fetch(source, headers: conditions(after: previous)) else { return nil }
        switch response.statusCode {
        case 304: return previous
        case 200: return version(of: response, body: data)
        default: return nil
        }
    }

    static func fileVersion(of source: URL) -> String? {
        var source = source
        source.removeAllCachedResourceValues()
        let date = try? source.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
        return date.map { String($0.timeIntervalSince1970) }
    }

    private static func conditions(after previous: String?) -> [String: String] {
        guard let previous else { return [:] }
        if previous.hasPrefix("\"") || previous.hasPrefix("W/\"") { return ["If-None-Match": previous] }
        if previous.hasSuffix(" GMT") { return ["If-Modified-Since": previous] }
        return [:]
    }

    private static func validator(of response: HTTPURLResponse) -> String? {
        response.value(forHTTPHeaderField: "ETag") ?? response.value(forHTTPHeaderField: "Last-Modified")
    }

    private static func version(of response: HTTPURLResponse, body: Data) -> String {
        validator(of: response) ?? SHA256.hash(data: body).map { String(format: "%02x", $0) }.joined()
    }

    private static func fetch(_ url: URL, headers: [String: String] = [:]) async throws -> (Data, HTTPURLResponse) {
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalAndRemoteCacheData, timeoutInterval: 10)
        for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let response = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        return (data, response)
    }
}
