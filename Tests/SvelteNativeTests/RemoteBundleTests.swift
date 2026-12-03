import Foundation
import Testing

@testable import SvelteNative

struct RemoteBundleTests {
    private func script(_ text: String) -> String {
        #"__nativeCommit(JSON.stringify([0, 1, 4, 0, 7, "span", 1, 1, 0, 2, 0, 0, 1, -3, "\#(text)"]));"#
    }

    private func text(_ runtime: SvelteRuntime) -> String? {
        runtime.store.root?.children.first?.children.first?.text
    }

    private func eventually(_ condition: () -> Bool) async throws {
        let deadline = ContinuousClock.now + .seconds(30)
        while !condition(), ContinuousClock.now < deadline {
            try await Task.sleep(for: .milliseconds(20))
        }
        #expect(condition())
    }

    @Test func loadsABundleFromADevServerAndReloadsWhenItChanges() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        server.serve(script("first"), at: "/app.js")
        let source = try #require(URL(string: "http://127.0.0.1:\(port)/app.js"))
        let runtime = SvelteRuntime(source: .devServer(source))
        runtime.start()
        try await eventually { text(runtime) == "first" }
        server.serve(script("second"), at: "/app.js")
        try await eventually { text(runtime) == "second" }
        #expect(runtime.error == nil)
    }

    @Test(arguments: ["/etag/app.js", "/dated/app.js", "/plain/app.js"])
    func pollsWithOneConditionalRequestAndReloadsWhenTheBundleChanges(path: String) async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        server.serve(script("first"), at: path)
        let source = try #require(URL(string: "http://127.0.0.1:\(port)\(path)"))
        let runtime = SvelteRuntime(source: .devServer(source))
        runtime.start()
        try await eventually { text(runtime) == "first" }
        let generation = runtime.generation
        let before = server.requests.count
        let polls = {
            server.requests.dropFirst(before).filter {
                $0.hasPrefix("HEAD") || $0 == "GET \(path)" || $0 == "GET \(path) conditional"
            }
        }
        let start = ContinuousClock.now
        try await Task.sleep(for: .seconds(1.2))
        let elapsed = ContinuousClock.now - start
        #expect(polls().count <= Int(elapsed / .milliseconds(500)) + 1, "\(polls().count) polls in \(elapsed)")
        try await eventually { polls().count >= 1 }
        #expect(runtime.generation == generation)
        let expected = path.hasPrefix("/plain/") ? "GET \(path)" : "GET \(path) conditional"
        #expect(polls().allSatisfy { $0 == expected }, "\(polls())")
        server.serve(script("second"), at: path)
        try await eventually { text(runtime) == "second" }
        #expect(runtime.error == nil)
    }

    private func checkScript(_ text: String) -> String {
        script(text)
            + #"""

            globalThis.__svelteNativeReply = (id, error, json) =>
              __nativeCommit(JSON.stringify([7, `check${id}`, 4, 2, id, json]));
            """#
    }

    private func check(_ runtime: SvelteRuntime, _ id: Int) async throws -> JSONValue? {
        _ = runtime.evaluate { $0.evaluateScript(#"__nativeCall(\#(id), "bundle", "isUpdated", "[]", [])"#) != nil }
        try await eventually { runtime.store.node(2)?.attributes["check\(id)"] != nil }
        return runtime.store.node(2)?.attributes["check\(id)"]
    }

    @Test func tellsTheBundleWhenItsFileChangesWithoutReloadingIt() async throws {
        let source = try bundle("first", server: nil)
        try checkScript("first").write(to: source, atomically: true, encoding: .utf8)
        let runtime = SvelteRuntime(source: .bundle(source))
        runtime.start()
        try await eventually { text(runtime) == "first" }
        let generation = runtime.generation
        #expect(try await check(runtime, 1) == "false")
        try checkScript("second").write(to: source, atomically: true, encoding: .utf8)
        try FileManager.default.setAttributes([.modificationDate: Date.now.addingTimeInterval(60)], ofItemAtPath: source.path)
        #expect(try await check(runtime, 2) == "true")
        #expect(runtime.generation == generation)
        #expect(text(runtime) == "first")
    }

    @Test func refusesToDownloadABundleSource() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        server.serve(script("first"), at: "/app.js")
        let source = try #require(URL(string: "http://127.0.0.1:\(port)/app.js"))
        let runtime = SvelteRuntime(source: .bundle(source))
        runtime.start()
        try await eventually { runtime.error != nil }
        #expect(runtime.error?.kind == .load)
        #expect(runtime.error?.message.contains(".devServer") == true)
        #expect(server.requests.isEmpty)
        #expect(text(runtime) == nil)
    }

    @Test func reportsNoUpdateForABundleInTheApp() async throws {
        let source = try bundle("bundled", server: nil)
        try checkScript("bundled").write(to: source, atomically: true, encoding: .utf8)
        let runtime = SvelteRuntime(source: .bundle(source))
        runtime.start()
        try await eventually { text(runtime) == "bundled" }
        #expect(try await check(runtime, 1) == "false")
    }

    @Test func reportsABundleThatTheServerDoesNotHave() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let source = try #require(URL(string: "http://127.0.0.1:\(port)/missing.js"))
        let runtime = SvelteRuntime(source: .devServer(source))
        runtime.start()
        try await eventually { runtime.error != nil }
        #expect(runtime.error?.message == "Couldn't load \(source.absoluteString): the server answered 404.")
    }

    @Test func suggestsStartingTheDevServerWhenNothingAnswers() async throws {
        let server = try TestServer()
        let port = try await server.start()
        server.stop()
        let source = try #require(URL(string: "http://127.0.0.1:\(port)/app.js"))
        let runtime = SvelteRuntime(source: .devServer(source))
        runtime.start()
        try await eventually { runtime.error != nil }
        let message = try #require(runtime.error?.message)
        #expect(message.hasPrefix("Couldn't load \(source.absoluteString): "))
        #expect(message.hasSuffix(" Check that the dev server is running, with npm run dev, then tap Reload."))
    }

    private func bundle(_ text: String, server: String?) throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let source = folder.appending(path: "app.js")
        try script(text).write(to: source, atomically: true, encoding: .utf8)
        if let server {
            try #"{"url":"\#(server)"}"#.write(to: folder.appending(path: "dev-server.json"), atomically: true, encoding: .utf8)
        }
        return source
    }

    @Test func loadsFromTheDevServerListedBesideTheBundle() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        server.serve(script("served"), at: "/app.js")
        let runtime = SvelteRuntime(source: .devServer(try bundle("bundled", server: "http://127.0.0.1:\(port)/app.js")))
        runtime.start()
        try await eventually { text(runtime) == "served" }
        server.serve(script("changed"), at: "/app.js")
        try await eventually { text(runtime) == "changed" }
        #expect(runtime.diagnostics.isEmpty)
    }

    @Test func reportsTheListedDevServerUntilItAnswers() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let address = "http://127.0.0.1:\(port)/app.js"
        let runtime = SvelteRuntime(source: .devServer(try bundle("stub", server: address)))
        runtime.start()
        try await eventually { runtime.error != nil }
        let message = try #require(runtime.error?.message)
        #expect(message.hasPrefix("Couldn't load \(address): the server answered 404."))
        #expect(text(runtime) != "stub")
        server.serve(script("served"), at: "/app.js")
        try await eventually { text(runtime) == "served" }
        #expect(runtime.error == nil)
        #expect(runtime.diagnostics.isEmpty)
    }

    @Test func suggestsCheckingTheNetworkWhenTheListedDevServerDoesNotAnswer() async throws {
        let server = try TestServer()
        let port = try await server.start()
        server.stop()
        let address = "http://127.0.0.1:\(port)/app.js"
        let runtime = SvelteRuntime(source: .devServer(try bundle("stub", server: address)))
        runtime.start()
        try await eventually { runtime.error != nil }
        let message = try #require(runtime.error?.message)
        #expect(message.hasPrefix("Couldn't load \(address): "))
        #expect(
            message.hasSuffix(
                " Check that npm run serve is running and that this device is on the same network as your Mac. The app loads from the server as soon as it answers."
            ))
    }

    @Test func ignoresTheListedDevServerForABundle() async throws {
        let runtime = SvelteRuntime(source: .bundle(try bundle("bundled", server: "http://127.0.0.1:9/app.js")))
        runtime.start()
        try await eventually { text(runtime) == "bundled" }
        #expect(runtime.diagnostics.isEmpty)
    }

    @Test func pointsTheDevServerAtViteByDefault() throws {
        #expect(SvelteSource.devServer() == .devServer(try #require(URL(string: "http://localhost:5173/app.js"))))
        #expect(SvelteSource.devServer(port: 5180, file: "main.js").url.absoluteString == "http://localhost:5180/main.js")
        #expect(SvelteSource.devServer().isDevServer)
        #expect(!SvelteSource.bundle(URL(filePath: "/tmp/app.js")).isDevServer)
    }
}
