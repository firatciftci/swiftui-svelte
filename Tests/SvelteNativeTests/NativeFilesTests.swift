import Foundation
import JavaScriptCore
import Testing

@testable import SvelteNative

struct NativeFilesTests {
    private func store() -> NativeFiles {
        NativeFiles(folder: FileManager.default.temporaryDirectory.appending(path: "NativeFilesTests-\(UUID().uuidString)"))
    }

    @Test func storesBytesAndReadsAnyRange() throws {
        let files = store()
        let info = try files.add(Data("héllo world".utf8), name: "blob", type: "text/plain")
        #expect(info.name == "blob.txt")
        #expect(info.type == "text/plain")
        #expect(info.size == 12)
        #expect(files.read(info.token, from: 7, to: 12) == Data("world".utf8))
        #expect(files.read(info.token, from: 0, to: 100) == Data("héllo world".utf8))
        #expect(files.read(info.token, from: 5, to: 2) == Data())
        #expect(files.read(999, from: 0, to: 1) == nil)
        let named = try files.add(Data([1, 2]), name: "photo.heic", type: "")
        #expect(named.name == "photo.heic")
        #expect(named.type.isEmpty)
    }

    @Test func copiesFilesKeepingTheirNamesAndTypes() throws {
        let files = store()
        let source = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString)-Report.pdf")
        try Data("%PDF".utf8).write(to: source)
        defer { try? FileManager.default.removeItem(at: source) }
        let copied = try files.add(copying: source, name: "Report.pdf")
        #expect(copied.name == "Report.pdf")
        #expect(copied.type == "application/pdf")
        #expect(copied.size == 4)
        #expect(FileManager.default.fileExists(atPath: source.path))
        let renamed = try files.add(copying: source, name: "../Copied:Report.pdf", type: .pdf)
        #expect(renamed.name == ".._Copied_Report.pdf")
        #expect(renamed.type == "application/pdf")
        #expect(files.url(of: renamed.token)?.path().hasPrefix(files.folder.path()) == true)
    }

    @Test func deletesAFileOnceEveryHolderLetsGo() throws {
        let files = store()
        let info = try files.add(Data([1]), name: "a.bin", type: "application/octet-stream")
        let url = try #require(files.url(of: info.token))
        files.retain(info.token)
        files.retain(info.token)
        let objectURL = try #require(files.objectURL(for: info.token))
        #expect(objectURL.hasPrefix("blob:sveltenative/"))
        #expect(files.fileURL(forObjectURL: objectURL) == url)
        #expect(files.objectURL(for: 999) == nil)
        files.release(info.token)
        files.release(info.token)
        #expect(FileManager.default.fileExists(atPath: url.path))
        files.revoke(objectURL)
        files.revoke(objectURL)
        #expect(files.fileURL(forObjectURL: objectURL) == nil)
        #expect(files.url(of: info.token) == nil)
        #expect(!FileManager.default.fileExists(atPath: url.deletingLastPathComponent().path))
    }

    @Test func resolvesObjectURLsForImages() throws {
        let files = store()
        let info = try files.add(Data([1]), name: "a.png", type: "image/png")
        let objectURL = try #require(files.objectURL(for: info.token))
        #expect(RemoteImage.url(.string(objectURL), files: files) == files.url(of: info.token))
        #expect(RemoteImage.url(.string("blob:sveltenative/gone"), files: files)?.absoluteString == "blob:sveltenative/gone")
        #expect(RemoteImage.url(.string("https://example.com/a.png"), files: files)?.host() == "example.com")
    }

    @Test func bridgesFilesIntoJavaScriptAsFileObjects() async throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        let info = try NativeFiles.shared.add(Data("picked".utf8), name: "Picked.txt", type: "text/plain")
        runtime.evaluate { context in
            context.globalObject.setValue(ScriptArgument.files([info]).bridged(in: context), forProperty: "picked")
            context.evaluateScript("picked[0].text().then((text) => { globalThis.pickedText = text; })")
        }
        let deadline = ContinuousClock.now + .seconds(5)
        func read(_ script: String) -> String? {
            runtime.evaluate { $0.evaluateScript(script)?.toString() }.flatMap(\.self)
        }
        while read("globalThis.pickedText") != "picked", ContinuousClock.now < deadline {
            try await Task.sleep(for: .milliseconds(10))
        }
        #expect(read("globalThis.pickedText") == "picked")
        #expect(
            read("[picked.length, picked[0] instanceof File, picked[0].name, picked[0].type, picked[0].size].join()")
                == "1,true,Picked.txt,text/plain,6")
        #expect(read("URL.createObjectURL(picked[0]).startsWith('blob:sveltenative/')") == "true")
    }
}
