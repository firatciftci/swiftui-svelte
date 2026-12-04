import Foundation
import Security
import Testing

@testable import SvelteNative

@MainActor
struct AppGroupTests {
    private let group = "group.dev.sveltenative.tests"

    private func runtime(_ name: String, group: String?) throws -> SvelteRuntime {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url), storage: name, appGroup: group)
        runtime.start()
        return runtime
    }

    private func evaluate(_ runtime: SvelteRuntime, _ script: String) -> String? {
        runtime.evaluate { $0.evaluateScript(script)?.toString() }.flatMap(\.self)
    }

    @Test func sharesLocalStorageWithAnotherTargetInTheGroup() async throws {
        let name = "test-\(UUID().uuidString)"
        defer { SvelteRuntime.clearStorage(name, appGroup: group) }
        let app = try runtime(name, group: group)
        _ = evaluate(app, "localStorage.setItem('token', 'shared'); localStorage.setItem('gone', 'soon')")
        _ = evaluate(app, "localStorage.removeItem('gone')")
        try await eventually { LocalStorage.items(of: name, in: group) == ["token": "shared"] }
        let extensionTarget = try runtime(name, group: group)
        #expect(evaluate(extensionTarget, "JSON.stringify(Object.entries(localStorage))") == #"[["token","shared"]]"#)
        let alone = try runtime(name, group: nil)
        #expect(evaluate(alone, "localStorage.getItem('token')") == "null")
        SvelteRuntime.clearStorage(name, appGroup: group)
        #expect(evaluate(try runtime(name, group: group), "localStorage.length") == "0")
    }

    @Test func upgradesASharedDatabaseOnceWhenTwoRuntimesOpenItAtOnce() async throws {
        let container = URL.temporaryDirectory.appending(path: "app-group-\(UUID().uuidString)", directoryHint: .isDirectory)
        defer { try? FileManager.default.removeItem(at: container) }
        let open = """
            globalThis.done = "";
            globalThis.upgrading = false;
            let upgrades = 0;
            const request = indexedDB.open("shared", 2);
            request.onupgradeneeded = () => {
              upgrades += 1;
              const store = request.result.createObjectStore("notes");
              globalThis.upgrading = true;
              const hold = () => {
                if (!globalThis.release) store.count().onsuccess = hold;
              };
              hold();
            };
            request.onsuccess = () =>
              (globalThis.done = JSON.stringify([request.result.version, upgrades, [...request.result.objectStoreNames]]));
            request.onerror = () => (globalThis.done = String(request.error));
            """
        try await withContainer(container) { group in
            let first = try runtime("app", group: group)
            let second = try runtime("app", group: group)
            _ = evaluate(first, open)
            try await eventually { evaluate(first, "String(upgrading)") == "true" }
            _ = evaluate(second, "globalThis.release = true")
            _ = evaluate(second, open)
            try await Task.sleep(for: .seconds(6))
            _ = evaluate(first, "globalThis.release = true")
            try await eventually { evaluate(first, "done")?.isEmpty == false && evaluate(second, "done")?.isEmpty == false }
            #expect(evaluate(first, "done") == #"[2,1,["notes"]]"#)
            #expect(evaluate(second, "done") == #"[2,0,["notes"]]"#)
            #expect(FileManager.default.fileExists(atPath: IndexedDBStore.url(for: "app", group: group).path(percentEncoded: false)))
        }
    }

    private func withContainer(_ container: URL, body: (String) async throws -> Void) async rethrows {
        let group = "\(self.group).\(UUID().uuidString)"
        AppGroup.containers.withLock { $0[group] = container }
        defer { AppGroup.containers.withLock { $0[group] = nil } }
        try await body(group)
    }

    @Test func placesFilesAndIndexedDBInTheGroupContainersLibrary() async {
        let container = URL(filePath: "/Users/tester/Library/Group Containers/\(group)", directoryHint: .isDirectory)
        await withContainer(container) { group in
            #expect(AppGroup.library(group) == container.appending(path: "Library", directoryHint: .isDirectory))
            #expect(
                AppFiles.root(group).path(percentEncoded: false)
                    == "/Users/tester/Library/Group Containers/\(self.group)/Library/Application Support/SvelteNative/"
            )
            #expect(
                IndexedDBStore.url(for: "app", group: group).path(percentEncoded: false)
                    == "/Users/tester/Library/Group Containers/\(self.group)/Library/SvelteNative/IndexedDB/app.sqlite"
            )
            var warnings: Array<String> = []
            #expect(AppGroup.resolve(group, warnings: &warnings) == group)
            #expect(warnings.isEmpty)
        }
        #expect(AppFiles.root(nil) == URL.applicationSupportDirectory.appending(path: "SvelteNative", directoryHint: .isDirectory))
        #expect(AppGroup.library(nil) == .libraryDirectory)
    }

    @Test func writesFilesIntoTheGroupContainer() async throws {
        let container = URL.temporaryDirectory.appending(path: "app-group-\(UUID().uuidString)", directoryHint: .isDirectory)
        defer { try? FileManager.default.removeItem(at: container) }
        try await withContainer(container) { group in
            let app = try runtime("app", group: group)
            _ = evaluate(
                app,
                #"globalThis.__svelteNativeReply = () => {}; __nativeCall(1, "files", "writeText", JSON.stringify(["notes/note.txt", "hi"]), [])"#
            )
            let note = container.appending(path: "Library/Application Support/SvelteNative/notes/note.txt")
            var written: String?
            try await eventually {
                app.settle()
                written = try? String(contentsOf: note, encoding: .utf8)
                return written != nil
            }
            #expect(written == "hi")
        }
    }

    @Test func keepsKeychainItemsInTheGroupsAccessGroup() {
        let query = Keychain.query("token", group: group)
        #expect(query[kSecAttrAccessGroup as String] as? String == group)
        #expect(query[kSecAttrService as String] as? String == "\(group).secureStorage")
        #expect(Keychain.query("token")[kSecAttrAccessGroup as String] == nil)
    }
}
