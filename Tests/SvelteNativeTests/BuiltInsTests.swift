import Foundation
import Testing

@testable import SvelteNative

struct BuiltInsTests {
    @Test func runsTheWebAPIsWithoutTheBuiltInsThatOtherEnginesLack() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name) }
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url), storage: name)
        runtime.start()
        let script = """
            for (const [owner, name] of [
              [Promise, "withResolvers"], [Object, "hasOwn"], [Array.prototype, "toSorted"],
              [Array.prototype, "toReversed"], [String.prototype, "isWellFormed"],
              [String.prototype, "toWellFormed"], [ArrayBuffer.prototype, "transfer"],
              [ArrayBuffer.prototype, "detached"],
            ]) delete owner[name];
            globalThis.done = "";
            (async () => {
              const results = [];
              const params = new URLSearchParams("b=2&a=1&\\uD800=3");
              params.sort();
              results.push(params.toString());
              results.push([...new Headers({ b: "2", a: "1" }).keys()].join());
              const target = new EventTarget();
              target.addEventListener("ping", () => results.push("ping"));
              target.dispatchEvent(new Event("ping"));
              const buffer = new Uint8Array([7, 8]).buffer;
              results.push([...new Uint8Array(structuredClone({ buffer }, { transfer: [buffer] }).buffer)].join());
              results.push(await (await fetch("http://127.0.0.1:\(port)/json")).text());
              const request = indexedDB.open("notes", 1);
              request.onupgradeneeded = () => request.result.createObjectStore("notes");
              await new Promise((resolve) => (request.onsuccess = resolve));
              const transaction = request.result.transaction(["notes", "notes"], "readwrite");
              transaction.objectStore("notes").put({ text: "a\\uD800" }, "lone");
              const get = transaction.objectStore("notes").get("lone");
              await new Promise((resolve) => (transaction.oncomplete = resolve));
              results.push(get.result.text === "a\\uD800");
              request.result.close();
              globalThis.done = JSON.stringify(results);
            })().catch((error) => (globalThis.done = `failed: ${error}`));
            """
        _ = runtime.evaluate { $0.evaluateScript(script) != nil }
        let done = { runtime.evaluate { $0.evaluateScript("done")?.toString() }.flatMap(\.self) ?? "" }
        try await eventually { !done().isEmpty }
        #expect(done() == #"["a=1&b=2&%EF%BF%BD=3","a,b","ping","7,8","{\"ok\":true,\"list\":[1,2,3]}",true]"#)
    }
}
