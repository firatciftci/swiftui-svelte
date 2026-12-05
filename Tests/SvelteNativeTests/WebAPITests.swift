import CryptoKit
import Foundation
import Synchronization
import Testing

@testable import SvelteNative

#if os(iOS)
    private let skippedCases = #"["navigator.clipboard writes and reads text"]"#
#else
    private let skippedCases = "[]"
#endif

struct WebAPITests {
    private struct Outcome: Decodable {
        let name: String
        let error: String?
    }

    private func evaluate(_ runtime: SvelteRuntime, _ script: String) -> String? {
        runtime.evaluate { $0.evaluateScript(script)?.toString() }.flatMap(\.self)
    }

    @Test func passesTheSharedWebSuite() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        let report = Mutex<String?>(nil)
        let callback: @Sendable (String) -> Void = { json in report.withLock { $0 = json } }
        let endpoints = #"{"http":"http://127.0.0.1:\#(port)","ws":"ws://127.0.0.1:\#(port)","skip":\#(skippedCases)}"#
        runtime.evaluate { context in
            context.setGlobal(
                "__nativeReport",
                context.function { context, arguments in
                    callback(arguments.argument(0, in: context).toString() ?? "")
                    return context.undefined()
                })
            _ = context.global.property("__runWebSuite").call([context.string(endpoints)])
        }
        let deadline = ContinuousClock.now + .seconds(90)
        while report.withLock({ $0 }) == nil, ContinuousClock.now < deadline {
            try await Task.sleep(for: .milliseconds(10))
        }
        #expect(runtime.error == nil)
        let json = try #require(report.withLock { $0 })
        let outcomes = try JSONDecoder().decode(Array<Outcome>.self, from: Data(json.utf8))
        #expect(outcomes.count >= 45)
        let failed = outcomes.filter { $0.error != nil }
        let gaps = JavaScriptEngine.default == .hermes ? Self.hermesGaps : [:]
        let failures = failed.filter { gaps[$0.name] == nil }.map { "\($0.name): \($0.error ?? "")" }
        #expect(failures.isEmpty, "\(failures.joined(separator: "\n"))")
        for (name, reason) in gaps.sorted(by: { $0.key < $1.key }) {
            withKnownIssue(Comment(rawValue: reason)) {
                #expect(!failed.contains { $0.name == name })
            }
        }
    }

    private static let hermesGaps = [
        "idb-keyval, idb, and Dexie run unchanged on IndexedDB":
            "Hermes's await calls Promise.prototype.then, which Dexie patches, so Dexie loses its transaction zone",
        "structuredClone transfers buffers": "Hermes has no ArrayBuffer.prototype.transfer, so a transferred buffer can't be detached",
        "structuredClone keeps resizable buffers and rejects out-of-bounds views": "Hermes has no resizable ArrayBuffer",
    ]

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
        let result = try await runWebScript(script, on: server) { produced, received in produced - received }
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
        let result = try await runWebScript(script, on: server) { read, sent in sent - read }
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
        let result = try await runWebScript(script, on: server) { _, sent in sent }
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
        let result = try await runWebScript(script, on: server) { read, sent in sent - read }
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
                const response = await fetch("http://127.0.0.1:\(port)/download?n=\(1 << 30)&i=" + index);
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
        let result = try await runWebScript(script, on: server, in: runtime) { _, _ in
            samples.withLock { $0.append(flow.suspended.load(ordering: .relaxed)) }
            return 0
        }
        #expect(result.report == "4096")
        #expect(samples.withLock { $0 } == [80, 80], "Every unread response should wait suspended")
    }

    @Test func keepsAPausedResponseFromTimingOut() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let total = 16 << 20
        let clock = ManualClock()
        let runtime = try webRuntime()
        runtime.engine.sync { $0.network.ticker = NetworkClient.Ticker(clock) }
        let report = Mutex<String?>(nil)
        runtime.evaluate { context in
            context.setGlobal("__nativeReport") { context, arguments in
                let json = arguments.argument(0, in: context).toString()
                report.withLock { $0 = json }
                return context.undefined()
            }
            _ = context.evaluateScript(
                """
                (async () => {
                  const response = await fetch("http://127.0.0.1:\(port)/download?n=\(total)", { timeout: 300 });
                  const reader = response.body.getReader();
                  let received = (await reader.read()).value.byteLength;
                  await new Promise((resolve) => { globalThis.resume = resolve; });
                  for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    received += value.byteLength;
                  }
                  return String(received);
                })().then(__nativeReport, (error) => __nativeReport(String(error)));
                """)
        }
        try await eventually { runtime.engine.fetchFlow.suspended.load(ordering: .relaxed) == 1 }
        runtime.engine.sync { _ in }
        clock.advance(by: .seconds(1))
        try await eventually { clock.sleepers == 0 }
        runtime.engine.sync { _ in }
        runtime.evaluate { _ = $0.evaluateScript("resume()") }
        try await eventually { report.withLock { $0 } != nil }
        #expect(report.withLock { $0 } == String(total))
    }
    @Test func exposesTheNativeCryptoAndProtocolGlobalsWithTheirErrors() throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        func thrown(_ call: String) -> String? {
            evaluate(runtime, "(() => { try { \(call); return 'none'; } catch (error) { return error.message; } })()")
        }
        #expect(evaluate(runtime, "JSON.stringify(__nativeProtocol)") == "\(NodeStore.protocolVersion)")
        #expect(thrown("__nativeRandomFill({ length: 4 })") == "The argument must be a TypedArray.")
        #expect(evaluate(runtime, "(() => { const a = new Uint8Array(4096); __nativeRandomFill(a); return a.some(Boolean); })()") == "true")
        #expect(evaluate(runtime, "(() => { const a = new Uint8Array(0); __nativeRandomFill(a); return a.length; })()") == "0")
    }

    @Test func sendsEachEnvironmentFieldWhenItsJSONValueChanges() throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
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

    @Test func sendsAFontScaleChangeBeforeReturning() throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        _ = evaluate(runtime, "globalThis.sent = []; globalThis.__svelteEnvironment = (json) => sent.push(json); ''")
        runtime.updateEnvironment(["keyboardHeight": 300])
        runtime.updateEnvironment(["fontScale": 1.5])
        #expect(
            runtime.engine.sync { $0.context?.evaluateScript("JSON.stringify(sent)")?.toString() }
                == #"["{\"keyboardHeight\":300}","{\"fontScale\":1.5}"]"#)
    }

    @Test func forwardsHostEnvironmentChangesToJavaScript() throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        let query = "matchMedia('(prefers-color-scheme: dark)').matches"
        runtime.updateEnvironment(["colorScheme": "light", "systemColorScheme": "light", "reduceMotion": false])
        #expect(evaluate(runtime, query) == "false")
        runtime.updateEnvironment(["colorScheme": "dark", "systemColorScheme": "dark", "reduceMotion": true])
        #expect(evaluate(runtime, query) == "true")
        #expect(evaluate(runtime, "matchMedia('(prefers-reduced-motion: reduce)').matches") == "true")
        #expect(evaluate(runtime, "navigator.languages.length > 0") == "true")
        #expect(evaluate(runtime, "navigator.userAgent")?.hasPrefix("sveltenative (") == true)
        #expect(evaluate(runtime, "navigator.hardwareConcurrency") == String(ProcessInfo.processInfo.activeProcessorCount))
        #expect(evaluate(runtime, "navigator.cookieEnabled") == "true")
        #expect(evaluate(runtime, "performance.timeOrigin % 1 !== 0") == "true")
        #expect(evaluate(runtime, "Math.abs(performance.timeOrigin + performance.now() - Date.now()) < 5") == "true")
        runtime.reload()
        #expect(evaluate(runtime, query) == "true")
    }

    private func storageRuntime(_ name: String) throws -> SvelteRuntime {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url), storage: name)
        runtime.start()
        return runtime
    }

    private func saved(_ name: String) -> [String: String] {
        let domain = UserDefaults.standard.persistentDomain(forName: "SvelteNative.localStorage.\(name)") ?? [:]
        return domain.compactMapValues { $0 as? String }
    }

    @Test func persistsLocalStorageInUserDefaults() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name) }
        let first = try storageRuntime(name)
        _ = evaluate(first, "localStorage.setItem('kept', 'yes'); localStorage.setItem('gone', 'soon')")
        try await eventually { saved(name) == ["kept": "yes", "gone": "soon"] }
        let second = try storageRuntime(name)
        #expect(evaluate(second, "localStorage.getItem('kept')") == "yes")
        _ = evaluate(second, "localStorage.setItem('count', 2); localStorage.removeItem('gone')")
        try await eventually { saved(name) == ["kept": "yes", "count": "2"] }
    }

    @Test func keepsTheKeysThatOtherRuntimesWrite() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name) }
        let first = try storageRuntime(name)
        let second = try storageRuntime(name)
        _ = evaluate(first, "localStorage.setItem('first', '1')")
        _ = evaluate(second, "localStorage.setItem('second', '2')")
        try await eventually { saved(name) == ["first": "1", "second": "2"] }
        _ = evaluate(first, "localStorage.clear()")
        try await eventually { saved(name) == ["second": "2"] }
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
        try await eventually { saved(one) == ["mine": "yes"] }
        #expect(evaluate(try storageRuntime(other), "String(localStorage.getItem('mine'))") == "null")
        #expect(saved(other).isEmpty)
    }

    @Test func persistsIndexedDBAcrossRuntimesUntilTheStorageIsCleared() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name) }
        let write = """
            globalThis.done = "";
            const request = indexedDB.open("notes", 1);
            request.onupgradeneeded = () => request.result.createObjectStore("notes", { autoIncrement: true });
            request.onsuccess = () => {
              const transaction = request.result.transaction("notes", "readwrite");
              transaction.objectStore("notes").put({ text: "kept", bytes: new Uint8Array([0, 1, 255]) }, "first");
              transaction.oncomplete = () => { request.result.close(); globalThis.done = "written"; };
            };
            """
        let read = """
            globalThis.done = "";
            const request = indexedDB.open("notes");
            request.onsuccess = () => {
              const database = request.result;
              if (!database.objectStoreNames.contains("notes")) return (globalThis.done = "empty");
              const get = database.transaction("notes").objectStore("notes").get("first");
              get.onsuccess = () => (globalThis.done = JSON.stringify([database.version, get.result.text, [...get.result.bytes]]));
            };
            request.onerror = () => (globalThis.done = String(request.error));
            """
        let first = try storageRuntime(name)
        _ = evaluate(first, write)
        try await eventually { evaluate(first, "done") == "written" }
        let second = try storageRuntime(name)
        _ = evaluate(second, read)
        try await eventually { evaluate(second, "done")?.isEmpty == false }
        #expect(evaluate(second, "done") == #"[1,"kept",[0,1,255]]"#)
        SvelteRuntime.clearStorage(name)
        let third = try storageRuntime(name)
        _ = evaluate(third, read)
        try await eventually { evaluate(third, "done")?.isEmpty == false }
        #expect(evaluate(third, "done") == "empty")
    }

    @Test func namesLocalStorageAfterTheBundleByDefault() throws {
        #expect(SvelteRuntime.storageName(for: .bundle(URL(filePath: "/app/Resources/app.js"))) == "app")
        #expect(SvelteRuntime.storageName(for: .devServer(try #require(URL(string: "http://localhost:5173/app.js?t=1")))) == "app")
        #expect(SvelteRuntime.storageName(for: .bundle(URL(filePath: "/app/Resources/settings.js"))) == "settings")
    }
}

extension WebAPITests {
    @Test func handsEachLargeTextToTheNativeCodecInOneCall() throws {
        struct Outcome: Decodable {
            struct Calls: Decodable, Equatable {
                let encode, decode, btoa, atob: Int
            }
            let calls: Calls
            let isSame: Bool
        }
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let context = try #require(makeTestContext())
        TextCodec.install(into: context)
        _ = context.evaluateScript(
            """
            globalThis.__calls = { encode: 0, decode: 0, btoa: 0, atob: 0 };
            const count = (name, native) => (...args) => {
              __calls[name]++;
              return native(...args);
            };
            const open = __nativeTextDecoder;
            globalThis.__nativeTextDecoder = (label, fatal) => {
              const decoder = open(label, fatal);
              decoder.decode = count("decode", decoder.decode);
              return decoder;
            };
            globalThis.__nativeUTF8Encode = count("encode", __nativeUTF8Encode);
            globalThis.__nativeBtoa = count("btoa", __nativeBtoa);
            globalThis.__nativeAtob = count("atob", __nativeAtob);
            """)
        _ = context.evaluateScript(try String(contentsOf: url, encoding: .utf8))
        let json = context.evaluateScript(
            """
            (() => {
              const text = "Satır İğdır 日本 😀 {\\"id\\": 1}, ".repeat(150000);
              const binary = "\\u{FF}\\u{0}abc\\u{80}".repeat(350000);
              const bytes = new TextEncoder().encode(text);
              const back = new TextDecoder().decode(bytes);
              const encoded = btoa(binary);
              const decoded = atob(encoded);
              return JSON.stringify({ calls: __calls, isSame: back === text && decoded === binary });
            })()
            """)
        let outcome = try JSONDecoder().decode(Outcome.self, from: Data(try #require(json?.toString()).utf8))
        #expect(outcome.isSame)
        #expect(outcome.calls == Outcome.Calls(encode: 1, decode: 1, btoa: 1, atob: 1))
    }
}
