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

    @Test func writesFilesAndIndexedDBIntoTheGroupContainer() async throws {
        let container = try #require(FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group))
        let library = container.appending(path: "Library", directoryHint: .isDirectory)
        #expect(AppFiles.root(group) == library.appending(path: "Application Support/SvelteNative", directoryHint: .isDirectory))
        #expect(AppFiles.root(nil) == URL.applicationSupportDirectory.appending(path: "SvelteNative", directoryHint: .isDirectory))
        #expect(IndexedDBStore.url(for: "app", group: group).path().hasPrefix(library.path()))
        let folder = "tests-\(UUID().uuidString)"
        defer { try? FileManager.default.removeItem(at: AppFiles.root(group).appending(path: folder)) }
        let app = try runtime("app", group: group)
        _ = evaluate(
            app,
            #"globalThis.__svelteNativeReply = () => {}; __nativeCall(1, "files", "writeText", JSON.stringify(["\#(folder)/note.txt", "hi"]), [])"#
        )
        var written: String?
        try await eventually {
            app.settle()
            written = try? String(contentsOf: AppFiles.root(group).appending(path: "\(folder)/note.txt"), encoding: .utf8)
            return written != nil
        }
        #expect(written == "hi")
    }

    @Test func keepsKeychainItemsInTheGroupsAccessGroup() {
        let query = Keychain.query("token", group: group)
        #expect(query[kSecAttrAccessGroup as String] as? String == group)
        #expect(query[kSecAttrService as String] as? String == "\(group).secureStorage")
        #expect(Keychain.query("token")[kSecAttrAccessGroup as String] == nil)
    }
}
