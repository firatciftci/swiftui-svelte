import CryptoKit
import Foundation

@MainActor final class LoadedBundle {
    let source: URL
    var version: String?

    init(source: URL) {
        self.source = source
    }

    func isUpdated() async -> Bool {
        guard let version else { return false }
        let latest = await BundleLoader.version(of: source, after: version)
        return latest != nil && latest != version
    }
}

nonisolated enum BundleLoader {
    struct Bundle: Sendable {
        let program: ScriptProgram
        let map: Data?
        let version: String?
    }

    struct Failure: Error {
        let message: String
    }

    private static let unreachable: Set<URLError.Code> = [
        .cannotConnectToHost, .cannotFindHost, .timedOut, .networkConnectionLost, .notConnectedToInternet,
    ]

    static func bundleURL(for source: URL, engine: JavaScriptEngine) -> URL {
        engine == .hermes ? source.deletingPathExtension().appendingPathExtension("hbc") : source
    }

    static func program(_ data: Data, engine: JavaScriptEngine) -> ScriptProgram? {
        switch engine {
        case .javaScriptCore: String(bytes: data, encoding: .utf8).map(ScriptProgram.source)
        case .hermes: .bytecode(data)
        }
    }

    static func load(_ source: URL, engine: JavaScriptEngine) -> Result<Bundle, Failure> {
        guard source.isFileURL else {
            return .failure(
                Failure(
                    message:
                        "Couldn't load \(source.absoluteString): a bundle source must be a file in the app. Load a bundle from a server with .devServer, which only debug builds have."
                ))
        }
        let url = bundleURL(for: source, engine: engine)
        guard let data = try? Data(contentsOf: url), let program = program(data, engine: engine) else {
            return .failure(Failure(message: "Couldn't load \(url.path(percentEncoded: false))."))
        }
        let map = try? Data(contentsOf: source.appendingPathExtension("map"))
        return .success(Bundle(program: program, map: map, version: fileVersion(of: url)))
    }

    static let devServerHint = " Check that the dev server is running, with npm run dev, then tap Reload."

    static func download(_ source: URL, engine: JavaScriptEngine, hint: String = devServerHint) async -> Result<Bundle, Failure> {
        do {
            let url = bundleURL(for: source, engine: engine)
            let (data, response) = try await fetch(url)
            guard response.statusCode == 200 else {
                return .failure(Failure(message: "Couldn't load \(url.absoluteString): the server answered \(response.statusCode)."))
            }
            guard let program = program(data, engine: engine) else {
                return .failure(Failure(message: "Couldn't load \(url.absoluteString): the bundle isn't valid for \(engine)."))
            }
            let map = try? await fetch(source.appendingPathExtension("map"))
            return .success(
                Bundle(program: program, map: map?.1.statusCode == 200 ? map?.0 : nil, version: version(of: response, body: data)))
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
