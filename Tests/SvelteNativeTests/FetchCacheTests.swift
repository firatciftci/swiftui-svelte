import Foundation
import Testing

@testable import SvelteNative

struct FetchCacheTests {
    @Test func revalidatesForNoCacheAndSkipsTheCacheForReloadAndNoStore() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let path = "/cache-\(UUID().uuidString).txt"
        server.serve("cached", at: path)
        let script = """
            (async () => {
              const url = "http://127.0.0.1:\(port)\(path)";
              for (const cache of ["default", "no-cache", "reload", "no-store"]) await (await fetch(url, { cache })).text();
              return "done";
            })().then(__nativeReport, (error) => __nativeReport(String(error)));
            """
        let result = try await runWebScript(script, on: server) { _, _ in 0 }
        #expect(result.report == "done")
        #expect(server.requests == ["GET \(path)", "GET \(path) conditional", "GET \(path)", "GET \(path)"])
    }
    @Test func leavesNoStoreResponsesOutOfTheCache() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let path = "/cache-\(UUID().uuidString).txt"
        server.serve("stored", at: path)
        let script = """
            (async () => {
              const url = "http://127.0.0.1:\(port)\(path)";
              await (await fetch(url, { cache: "no-store" })).text();
              const cached = await fetch(url, { cache: "only-if-cached", mode: "same-origin" }).then(() => "cached", () => "missing");
              await (await fetch(url, { cache: "reload" })).text();
              const reloaded = await fetch(url, { cache: "only-if-cached", mode: "same-origin" }).then(() => "cached", () => "missing");
              return `${cached} ${reloaded}`;
            })().then(__nativeReport, (error) => __nativeReport(String(error)));
            """
        let result = try await runWebScript(script, on: server) { _, _ in 0 }
        #expect(result.report == "missing cached")
    }
}
