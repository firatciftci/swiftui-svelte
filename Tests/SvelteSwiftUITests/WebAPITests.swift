import CryptoKit
import Foundation
import JavaScriptCore
import Synchronization
import Testing

@testable import SvelteSwiftUI

struct WebAPITests {
    private struct Outcome: Decodable {
        let name: String
        let error: String?
    }

    private func evaluate(_ runtime: SvelteRuntime, _ script: String) -> String? {
        runtime.evaluate { $0.evaluateScript(script)?.toString() }.flatMap(\.self)
    }

    @Test func passesTheSharedWebSuiteInJavaScriptCore() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: url)
        runtime.start()
        let report = Mutex<String?>(nil)
        let callback: @convention(block) @Sendable (String) -> Void = { json in report.withLock { $0 = json } }
        let endpoints = #"{"http":"http://127.0.0.1:\#(port)","ws":"ws://127.0.0.1:\#(port)"}"#
        runtime.evaluate { context in
            context.globalObject.setValue(callback, forProperty: "__nativeReport")
            context.objectForKeyedSubscript("__runWebSuite")?.call(withArguments: [endpoints])
        }
        let deadline = ContinuousClock.now + .seconds(90)
        while report.withLock({ $0 }) == nil, ContinuousClock.now < deadline {
            try await Task.sleep(for: .milliseconds(10))
        }
        #expect(runtime.error == nil)
        let json = try #require(report.withLock { $0 })
        let outcomes = try JSONDecoder().decode(Array<Outcome>.self, from: Data(json.utf8))
        #expect(outcomes.count >= 45)
        let failures = outcomes.compactMap { outcome in outcome.error.map { "\(outcome.name): \($0)" } }
        #expect(failures.isEmpty, "\(failures.joined(separator: "\n"))")
    }

    private func webRuntime() throws -> SvelteRuntime {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: url)
        runtime.start()
        return runtime
    }

    private func run(
        _ script: String, on server: TestServer, in given: SvelteRuntime? = nil, lead: @escaping @Sendable (Int, Int) -> Int
    ) async throws -> (
        report: String?, lead: Int
    ) {
        let runtime = try given ?? webRuntime()
        let report = Mutex<String?>(nil)
        let maximum = Mutex(0)
        let done: @convention(block) @Sendable (String) -> Void = { json in report.withLock { $0 = json } }
        let progress: @convention(block) @Sendable (Int) -> Void = { bytes in
            let ahead = lead(bytes, server.transferredBodyBytes)
            maximum.withLock { $0 = max($0, ahead) }
        }
        runtime.evaluate { context in
            context.globalObject.setValue(done, forProperty: "__nativeReport")
            context.globalObject.setValue(progress, forProperty: "__nativeProgress")
            context.evaluateScript(script)
        }
        let deadline = ContinuousClock.now + .seconds(60)
        while report.withLock({ $0 }) == nil, ContinuousClock.now < deadline {
            try await Task.sleep(for: .milliseconds(10))
        }
        return (report.withLock { $0 }, maximum.withLock { $0 })
    }

    @Test func streamsLargeRequestBodiesAsTheServerTakesThem() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let chunks = 4096
        let script = """
            (() => {
              let sent = 0;
              const body = new ReadableStream({
                pull(controller) {
                  if (sent === \(chunks)) controller.close();
                  else controller.enqueue(new Uint8Array(65536).fill(sent++ % 256));
                  if (sent % 16 === 0) __nativeProgress(sent * 65536);
                },
              });
              fetch("http://127.0.0.1:\(port)/upload", { method: "POST", body, duplex: "half" })
                .then((response) => response.text())
                .then(__nativeReport, (error) => __nativeReport(String(error)));
            })()
            """
        let result = try await run(script, on: server) { produced, received in produced - received }
        var hash = SHA256()
        for index in 0..<chunks { hash.update(data: Data(repeating: UInt8(index % 256), count: 65536)) }
        let digest = hash.finalize().map { String(format: "%02x", $0) }.joined()
        #expect(result.report == #"{"bytes":\#(chunks * 65536),"sha256":"\#(digest)","chunked":true}"#)
        #expect(result.lead < 32 << 20, "The app got \(result.lead >> 20) MB ahead of the server")
    }

    @Test func pausesResponsesThatTheAppReadsSlowly() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let total = 256 << 20
        let script = """
            (async () => {
              const response = await fetch("http://127.0.0.1:\(port)/download?n=\(total)");
              const reader = response.body.getReader();
              let received = 0;
              let mark = 0;
              for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                received += value.byteLength;
                if (received - mark >= 1048576) {
                  if (mark === 0) for (const until = Date.now() + 500; Date.now() < until; );
                  mark = received;
                  __nativeProgress(received);
                  await new Promise((resolve) => setTimeout(resolve, 10));
                }
              }
              return String(received);
            })().then(__nativeReport, (error) => __nativeReport(String(error)));
            """
        let result = try await run(script, on: server) { read, sent in sent - read }
        #expect(result.report == String(total))
        #expect(result.lead < 64 << 20, "The server got \(result.lead >> 20) MB ahead of the app")
    }

    @Test func keepsOtherFetchesFlowingWhileAResponseWaitsToBeRead() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let script = """
            (async () => {
              const waiting = await fetch("http://127.0.0.1:\(port)/download?n=\(256 << 20)");
              const reader = waiting.body.getReader();
              await reader.read();
              await new Promise((resolve) => setTimeout(resolve, 200));
              const other = await fetch("http://127.0.0.1:\(port)/download?n=4096");
              const size = (await other.arrayBuffer()).byteLength;
              __nativeProgress(0);
              await reader.cancel();
              return String(size);
            })().then(__nativeReport, (error) => __nativeReport(String(error)));
            """
        let result = try await run(script, on: server) { _, sent in sent }
        #expect(result.report == "4096")
        #expect(result.lead < 64 << 20, "The server sent \(result.lead >> 20) MB that the app never read")
    }

    @Test func stopsDownloadingAResponseTheAppStopsReading() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let script = """
            (async () => {
              const response = await fetch("http://127.0.0.1:\(port)/download?n=\(256 << 20)");
              const reader = response.body.getReader();
              let received = 0;
              let mark = 0;
              while (received < 32 << 20) {
                received += (await reader.read()).value.byteLength;
                if (received - mark >= 1048576) {
                  mark = received;
                  await new Promise((resolve) => setTimeout(resolve, 10));
                }
              }
              await new Promise((resolve) => setTimeout(resolve, 3000));
              __nativeProgress(received);
              await reader.cancel();
              return "done";
            })().then(__nativeReport, (error) => __nativeReport(String(error)));
            """
        let result = try await run(script, on: server) { read, sent in sent - read }
        #expect(result.report == "done")
        #expect(result.lead < 64 << 20, "The server got \(result.lead >> 20) MB ahead of an app that stopped reading")
    }

    @Test func keepsFetchingWhileManyResponsesGoUnread() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let script = """
            (async () => {
              const readers = [];
              for (let index = 0; index < 80; index++) {
                const response = await fetch("http://127.0.0.1:\(port)/download?n=\(8 << 20)&i=" + index);
                readers.push(response.body.getReader());
              }
              await new Promise((resolve) => setTimeout(resolve, 200));
              __nativeProgress(0);
              await new Promise((resolve) => setTimeout(resolve, 1300));
              __nativeProgress(0);
              const other = await fetch("http://127.0.0.1:\(port)/download?n=4096");
              const size = (await other.arrayBuffer()).byteLength;
              await Promise.all(readers.map((reader) => reader.cancel()));
              return String(size);
            })().then(__nativeReport, (error) => __nativeReport(String(error)));
            """
        let runtime = try webRuntime()
        let flow = runtime.engine.fetchFlow
        let samples = Mutex<Array<Int>>([])
        let result = try await run(script, on: server, in: runtime) { _, _ in
            samples.withLock { $0.append(flow.parked.load(ordering: .relaxed)) }
            return 0
        }
        #expect(result.report == "4096")
        let parked = samples.withLock { $0 }
        #expect(parked.count == 2)
        #expect(parked.first ?? .max <= 8, "\(parked.first ?? 0) deliveries held a thread at once")
        #expect(parked.last == 0, "\(parked.last ?? 0) deliveries still hold a thread")
    }

    @Test func keepsAPausedResponseFromTimingOut() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let total = 16 << 20
        let script = """
            (async () => {
              const response = await fetch("http://127.0.0.1:\(port)/download?n=\(total)", { timeout: 300 });
              const reader = response.body.getReader();
              let received = (await reader.read()).value.byteLength;
              await new Promise((resolve) => setTimeout(resolve, 1000));
              for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                received += value.byteLength;
              }
              return String(received);
            })().then(__nativeReport, (error) => __nativeReport(String(error)));
            """
        let result = try await run(script, on: server) { _, _ in 0 }
        #expect(result.report == String(total))
    }

    @Test func encodesAndDecodesLargeTextAtNativeSpeed() throws {
        struct Timings: Decodable {
            let encode, decode, btoa, atob: Double
            let isSame: Bool
        }
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: url)
        runtime.start()
        let json = evaluate(
            runtime,
            """
            (() => {
              const text = "Satır İğdır 日本 😀 {\\"id\\": 1}, ".repeat(150000);
              const binary = "\\u{FF}\\u{0}abc\\u{80}".repeat(350000);
              const time = (run) => {
                const start = performance.now();
                const value = run();
                return [performance.now() - start, value];
              };
              const [encode, bytes] = time(() => new TextEncoder().encode(text));
              const [decode, back] = time(() => new TextDecoder().decode(bytes));
              const [btoaTime, encoded] = time(() => btoa(binary));
              const [atobTime, decoded] = time(() => atob(encoded));
              return JSON.stringify({ encode, decode, btoa: btoaTime, atob: atobTime, isSame: back === text && decoded === binary });
            })()
            """)
        let timings = try JSONDecoder().decode(Timings.self, from: Data(try #require(json).utf8))
        #expect(timings.isSame)
        #expect(timings.encode < 60)
        #expect(timings.decode < 60)
        #expect(timings.btoa < 60)
        #expect(timings.atob < 60)
    }

    @Test func exposesTheNativeCryptoAndProtocolGlobalsWithTheirErrors() throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: url)
        runtime.start()
        func thrown(_ call: String) -> String? {
            evaluate(runtime, "(() => { try { \(call); return 'none'; } catch (error) { return error.message; } })()")
        }
        #expect(evaluate(runtime, "JSON.stringify(__nativeProtocols)") == "[\(NodeStore.protocolVersion)]")
        #expect(
            evaluate(runtime, "Array.from(__nativeDigest('SHA-256', new Uint8Array([97, 98, 99])).slice(0, 4)).join()")
                == "186,120,22,191"
        )
        #expect(thrown("__nativeDigest('MD5', new Uint8Array(1))") == "Unsupported digest algorithm MD5.")
        #expect(thrown("__nativeDigest('SHA-256', [1, 2])") == "The data must be a TypedArray.")
        #expect(thrown("__nativeRandomFill({ length: 4 })") == "The argument must be a TypedArray.")
        #expect(evaluate(runtime, "(() => { const a = new Uint8Array(4096); __nativeRandomFill(a); return a.some(Boolean); })()") == "true")
        #expect(evaluate(runtime, "(() => { const a = new Uint8Array(0); __nativeRandomFill(a); return a.length; })()") == "0")
    }

    @Test func sendsEachEnvironmentFieldWhenItsJSONValueChanges() throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: url)
        runtime.start()
        _ = evaluate(runtime, "globalThis.sent = []; globalThis.__svelteEnvironment = (json) => sent.push(json); ''")
        runtime.updateEnvironment(["probe": 1, "insets": ["top": 1]])
        runtime.updateEnvironment(["probe": 1, "insets": ["top": 1]])
        runtime.updateEnvironment(["probe": true, "insets": ["top": 1]])
        runtime.updateEnvironment(["probe": true, "insets": ["top": 2]])
        runtime.settle()
        #expect(
            evaluate(runtime, "JSON.stringify(sent)")
                == #"["{\"insets\":{\"top\":1},\"probe\":1}","{\"probe\":true}","{\"insets\":{\"top\":2}}"]"#)
    }

    @Test func forwardsHostEnvironmentChangesToJavaScript() throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: url)
        runtime.start()
        let query = "matchMedia('(prefers-color-scheme: dark)').matches"
        runtime.updateEnvironment(["colorScheme": "light", "systemColorScheme": "light", "reduceMotion": false])
        #expect(evaluate(runtime, query) == "false")
        runtime.updateEnvironment(["colorScheme": "dark", "systemColorScheme": "dark", "reduceMotion": true])
        #expect(evaluate(runtime, query) == "true")
        #expect(evaluate(runtime, "matchMedia('(prefers-reduced-motion: reduce)').matches") == "true")
        #expect(evaluate(runtime, "navigator.languages.length > 0") == "true")
        #expect(evaluate(runtime, "navigator.userAgent")?.hasPrefix("swiftui-svelte (") == true)
        runtime.reload()
        #expect(evaluate(runtime, query) == "true")
    }

    private func storageRuntime(_ name: String) throws -> SvelteRuntime {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: url, storage: name)
        runtime.start()
        return runtime
    }

    private func saved(_ name: String) -> [String: String] {
        let domain = UserDefaults.standard.persistentDomain(forName: "SvelteSwiftUI.localStorage.\(name)") ?? [:]
        return domain.compactMapValues { $0 as? String }
    }

    @Test func persistsLocalStorageInUserDefaults() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name) }
        let first = try storageRuntime(name)
        _ = evaluate(first, "localStorage.setItem('kept', 'yes'); localStorage.setItem('gone', 'soon')")
        try await Task.sleep(for: .milliseconds(20))
        #expect(saved(name) == ["kept": "yes", "gone": "soon"])
        let second = try storageRuntime(name)
        #expect(evaluate(second, "localStorage.getItem('kept')") == "yes")
        _ = evaluate(second, "localStorage.setItem('count', 2); localStorage.removeItem('gone')")
        try await Task.sleep(for: .milliseconds(20))
        #expect(saved(name) == ["kept": "yes", "count": "2"])
    }

    @Test func keepsTheKeysThatOtherRuntimesWrite() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name) }
        let first = try storageRuntime(name)
        let second = try storageRuntime(name)
        _ = evaluate(first, "localStorage.setItem('first', '1')")
        _ = evaluate(second, "localStorage.setItem('second', '2')")
        try await Task.sleep(for: .milliseconds(20))
        #expect(saved(name) == ["first": "1", "second": "2"])
        _ = evaluate(first, "localStorage.clear()")
        try await Task.sleep(for: .milliseconds(20))
        #expect(saved(name) == ["second": "2"])
        let third = try storageRuntime(name)
        #expect(evaluate(third, "JSON.stringify(Object.keys(localStorage))") == #"["second"]"#)
    }

    @Test func separatesLocalStorageByName() async throws {
        let one = "test-\(UUID().uuidString)"
        let other = "test-\(UUID().uuidString)"
        defer {
            SvelteRuntime.clearStorage(one)
            SvelteRuntime.clearStorage(other)
        }
        _ = evaluate(try storageRuntime(one), "localStorage.setItem('mine', 'yes')")
        try await Task.sleep(for: .milliseconds(20))
        #expect(evaluate(try storageRuntime(other), "String(localStorage.getItem('mine'))") == "null")
        #expect(saved(other).isEmpty)
    }

    @Test func namesLocalStorageAfterTheBundleByDefault() throws {
        #expect(SvelteRuntime.storageName(for: URL(filePath: "/app/Resources/app.js")) == "app")
        #expect(SvelteRuntime.storageName(for: try #require(URL(string: "http://localhost:5173/app.js?t=1"))) == "app")
        #expect(SvelteRuntime.storageName(for: URL(filePath: "/app/Resources/settings.js")) == "settings")
    }

    @Test func sendsCookiesOnlyAsTheCredentialsModeAllows() throws {
        let api = try #require(URL(string: "https://api.example.com/v1/me"))
        let other = try #require(URL(string: "https://other.example.com/v1/me"))
        let origin = NetworkClient.origin(of: try #require(URL(string: "https://API.example.com:443/app.js")))
        #expect(origin == "https://api.example.com:443")
        #expect(NetworkClient.origin(of: try #require(URL(string: "file:///app/app.js"))) == nil)
        #expect(NetworkClient.sendsCookies("same-origin", to: api, from: origin))
        #expect(!NetworkClient.sendsCookies("same-origin", to: other, from: origin))
        #expect(!NetworkClient.sendsCookies("same-origin", to: api, from: nil))
        #expect(!NetworkClient.sendsCookies("omit", to: api, from: origin))
        #expect(NetworkClient.sendsCookies("include", to: other, from: nil))
    }

    @Test func waitsForResponsesUnlessTheRequestSetsATimeout() throws {
        func request(_ timeout: String) throws -> NetworkClient.FetchRequest {
            let json =
                #"{"url":"https://example.com","method":"GET","headers":[],"redirect":"follow","credentials":"omit","cache":"default","timeout":\#(timeout)}"#
            return try JSONDecoder().decode(NetworkClient.FetchRequest.self, from: Data(json.utf8))
        }
        let timed = try request("2500")
        #expect(NetworkClient.urlRequest(timed, to: try #require(URL(string: timed.url)), from: nil).timeoutInterval == .infinity)
        #expect(NetworkClient.idleTimeout(timed) == 2.5)
        #expect(NetworkClient.idleTimeout(try request("null")) == nil)
        #expect(NetworkClient.idleTimeout(try request("0")) == nil)
        #expect(NetworkClient.idleTimeout(try request("-5")) == nil)
    }

    @Test func namesURLErrorsSoAppsCanTellOfflineFromOtherFailures() {
        func name(_ error: any Error) -> JSONValue? {
            guard case let .object(fields) = NetworkClient.failure(error) else { return nil }
            return fields["name"]
        }
        guard case let .object(refused) = NetworkClient.failure(URLError(.cannotConnectToHost)) else {
            Issue.record("The failure isn't an object")
            return
        }
        #expect(refused["name"] == "cannotConnectToHost")
        #expect(refused["code"] == .number(Double(URLError.cannotConnectToHost.rawValue)))
        #expect(name(URLError(.notConnectedToInternet)) == "notConnectedToInternet")
        #expect(name(URLError(.dnsLookupFailed)) == "dnsLookupFailed")
        #expect(name(URLError(.badURL)) == "unknown")
        #expect(name(CocoaError(.fileNoSuchFile)) == "unknown")
    }
}
