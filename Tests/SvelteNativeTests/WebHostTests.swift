import Foundation
import JavaScriptCore
import Testing

@testable import SvelteNative

struct WebHostTests {
    private func value(_ runtime: SvelteRuntime, _ script: String) -> String {
        runtime.evaluate { $0.evaluateScript(script)?.toString() }.flatMap(\.self) ?? ""
    }

    @Test func watchesALongDownloadWithOneTimer() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let runtime = try webRuntime()
        _ = value(
            runtime,
            """
            globalThis.done = "";
            fetch("http://127.0.0.1:\(port)/download?n=\(16 << 20)", { timeout: 5000 })
              .then((response) => response.arrayBuffer())
              .then((buffer) => (globalThis.done = String(buffer.byteLength)), (error) => (globalThis.done = String(error)));
            """)
        try await eventually { !value(runtime, "done").isEmpty }
        #expect(value(runtime, "done") == String(16 << 20))
        #expect(runtime.engine.sync { $0.network.watchdogs } <= 2)
    }

    @Test func failsAWebSocketWhoseSendFails() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let runtime = try webRuntime()
        _ = value(
            runtime,
            """
            globalThis.events = [];
            globalThis.socket = new WebSocket("ws://127.0.0.1:\(port)/ws");
            socket.onopen = () => events.push("open");
            socket.onerror = () => events.push("error");
            socket.onclose = (event) => events.push(`close ${event.code} ${event.wasClean}`);
            """)
        try await eventually { value(runtime, "events.join()") == "open" }
        runtime.engine.sync { engine in
            _ = engine.context?.evaluateScript("socket.send('hello')")
            engine.network.sent(5, on: 1, error: URLError(.networkConnectionLost))
        }
        try await eventually { value(runtime, "events.length") == "3" }
        #expect(value(runtime, "events.join()") == "open,error,close 1006 false")
        try await Task.sleep(for: .milliseconds(100))
        #expect(value(runtime, "`${socket.readyState} ${socket.bufferedAmount}`") == "3 5")
    }

    @Test func closesLiveStorageWhenTheStorageIsCleared() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name) }
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url), storage: name)
        runtime.start()
        _ = value(
            runtime,
            """
            globalThis.events = [];
            localStorage.setItem("kept", "yes");
            const request = indexedDB.open("notes", 1);
            request.onupgradeneeded = () => request.result.createObjectStore("notes");
            request.onsuccess = () => {
              globalThis.database = request.result;
              database.onclose = () => events.push("close");
              events.push("open");
            };
            """)
        try await eventually { value(runtime, "events.join()") == "open" }
        SvelteRuntime.clearStorage(name)
        try await eventually { value(runtime, "events.join()") == "open,close" }
        #expect(value(runtime, "String(localStorage.getItem('kept'))") == "null")
        _ = value(
            runtime,
            """
            const again = indexedDB.open("notes");
            again.onsuccess = () => {
              events.push(again.result.objectStoreNames.length === 0 ? "empty" : "kept");
              again.result.close();
            };
            again.onerror = () => events.push(String(again.error));
            """)
        try await eventually { value(runtime, "events.length") == "3" }
        #expect(value(runtime, "events.join()") == "open,close,empty")
    }

    @Test func namesIndexedDBFilesApartWhenOnlyCaseOrNormalizationDiffers() {
        let names = ["Notes", "notes", "NOTES", "caf\u{E9}", "cafe\u{301}", "100%", "100%25", "a/b", "a%2Fb"]
        let files = names.map { IndexedDBStore.url(for: $0).lastPathComponent.lowercased() }
        #expect(Set(files).count == names.count)
        #expect(files.allSatisfy { $0.allSatisfy { $0.isASCII && $0 != "/" } })
    }

    @Test func dropsAuthorizationWhenARedirectChangesOrigin() async throws {
        let first = try TestServer()
        let second = try TestServer()
        let firstPort = try await first.start()
        let secondPort = try await second.start()
        defer {
            first.stop()
            second.stop()
        }
        let runtime = try webRuntime()
        _ = value(
            runtime,
            """
            globalThis.done = "";
            (async () => {
              const seen = async (target) => {
                const response = await fetch(`http://127.0.0.1:\(firstPort)/redirect?to=${encodeURIComponent(target)}`, {
                  headers: { Authorization: "Bearer x", "X-Other": "kept" },
                });
                const echoed = await response.json();
                return `${echoed.headers.authorization ?? "none"}/${echoed.headers["x-other"]}`;
              };
              globalThis.done = [
                await seen("/echo"),
                await seen("http://127.0.0.1:\(secondPort)/echo"),
                await seen("http://localhost:\(firstPort)/echo"),
              ].join();
            })().catch((error) => (globalThis.done = String(error)));
            """)
        try await eventually { !value(runtime, "done").isEmpty }
        #expect(value(runtime, "done") == "Bearer x/kept,none/kept,none/kept")
    }

    @Test func refusesAnAESGCMIVShorterThanCryptoKitTakes() async throws {
        let runtime = try webRuntime()
        _ = value(
            runtime,
            """
            globalThis.done = "";
            (async () => {
              const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 128 }, false, ["encrypt"]);
              const encrypt = (length) =>
                crypto.subtle.encrypt({ name: "AES-GCM", iv: new Uint8Array(length) }, key, new Uint8Array(4)).then(
                  (sealed) => sealed.byteLength,
                  (error) => error.name,
                );
              globalThis.done = (await Promise.all([8, 11, 12, 16].map(encrypt))).join();
            })();
            """)
        try await eventually { !value(runtime, "done").isEmpty }
        #expect(value(runtime, "done") == "NotSupportedError,NotSupportedError,20,20")
    }

    @Test func drawsKeysAndRandomValuesFromTheSecureGenerator() throws {
        let first = try SecureRandom.bytes(32)
        let second = try SecureRandom.bytes(32)
        #expect(first.count == 32)
        #expect(first != second)
        #expect(try SecureRandom.bytes(0).isEmpty)
    }
}
