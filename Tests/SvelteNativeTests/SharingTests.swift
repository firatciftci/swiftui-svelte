import Foundation
import Testing
import UniformTypeIdentifiers

@testable import SvelteNative

struct SharingTests {
    private func store() -> NativeFiles {
        NativeFiles(folder: FileManager.default.temporaryDirectory.appending(path: "SharingTests-\(UUID().uuidString)"))
    }

    private func wired(_ info: NativeFileInfo, name: String? = nil) -> JSONValue {
        var fields: [String: JSONValue] = ["$blob": JSONValue(info.token), "type": .string(info.type)]
        if let name { fields["name"] = .string(name) }
        return .object(fields)
    }

    @Test func readsTextLinksAndFilesFromOneItemOrAnArray() throws {
        let files = store()
        let info = try files.add(Data("hi".utf8), name: "blob", type: "text/plain")
        #expect(SharedItem.items(nil, files: files).isEmpty)
        #expect(SharedItem.items(.string("Hello"), files: files).map(\.content) == [.text("Hello")])
        let link = try #require(URL(string: "https://svelte.dev"))
        let file = try #require(WiredBlob(wired(info, name: "Notes.txt")))
        #expect(
            SharedItem.items(.array([.string("https://svelte.dev"), wired(info, name: "Notes.txt"), .null, .object([:])]), files: files)
                .map(\.content) == [.link(link), .file(file)])
        #expect(file == WiredBlob(token: info.token, type: "text/plain", name: "Notes.txt"))
    }

    @Test func sharesOnlyWebAndContactSchemesAsLinksAndDropsScriptURLs() throws {
        let scripts = [
            "javascript:alert(1)", "JAVASCRIPT:alert(1)", " javascript:alert(1)", "java\tscript:alert(1)", "\u{1}javascript:x",
            "vbscript:x", "data:text/html,x", "javascript://[/%0aalert(1)",
        ]
        for script in scripts {
            #expect(SharedItem.items(.string(script), files: store()).isEmpty, "\(script)")
        }
        for link in ["https://example.com", "http://x.test", "mailto:a@b.test", "tel:+1", "sms:+1"] {
            let url = try #require(URL(string: link))
            #expect(SharedItem.items(.string(link), files: store()).map(\.content) == [.link(url)], "\(link)")
        }
        #expect(SharedItem.items(.string("hello"), files: store()).map(\.content) == [.text("hello")])
        #expect(SharedItem.items(.string("ftp://x.test"), files: store()).map(\.content) == [.text("ftp://x.test")])
        #expect(SharedItem.items(.string("  "), files: store()).isEmpty)
        #expect(SharedItem.items(.array([.string("javascript:x"), .string("hello")]), files: store()).map(\.content) == [.text("hello")])
    }

    @Test func titlesItemsByTheirTextLinkOrFileName() throws {
        let files = store()
        let info = try files.add(Data("hi".utf8), name: "blob", type: "text/plain")
        let items = SharedItem.items(
            .array([.string("Hello"), .string("https://svelte.dev"), wired(info, name: "Notes.txt"), wired(info)]), files: files)
        #expect(items.map(\.title) == ["Hello", "https://svelte.dev", "Notes.txt", "blob.txt"])
    }

    @Test func sharesAFileUnderItsOwnNameWithAnExtension() throws {
        let files = store()
        let info = try files.add(Data("hi".utf8), name: "blob", type: "text/plain")
        let original = try #require(files.url(of: info.token))
        #expect(try files.url(of: info.token, named: nil, type: "text/plain") == original)
        #expect(try files.url(of: info.token, named: "blob.txt", type: "text/plain") == original)
        let named = try files.url(of: info.token, named: "Notes", type: "text/plain")
        #expect(named.lastPathComponent == "Notes.txt")
        #expect(named != original)
        #expect(try Data(contentsOf: named) == Data("hi".utf8))
        #expect(named.path().hasPrefix(files.folder.path()))
        #expect(throws: (any Error).self) { try files.url(of: 999, named: "x", type: "") }
        let shared = try #require(SharedItem.items(wired(info, name: "Report:1.txt"), files: files).first)
        #expect(try shared.url().lastPathComponent == "Report_1.txt")
        #expect(throws: (any Error).self) { try SharedItem.items(.string("Hello"), files: files).first?.url() }
    }

    @Test func previewsImageFilesAndTheChosenTitleAndImage() throws {
        let files = store()
        let photo = try files.add(Data([0xFF, 0xD8]), name: "Photo.jpg", type: "image/jpeg")
        let notes = try files.add(Data("hi".utf8), name: "Notes.txt", type: "text/plain")
        let items = SharedItem.items(.array([wired(photo), wired(notes), .string("Hello")]), files: files)
        let previews = items.map { SharePreviewContent(item: $0, chosen: nil, files: files) }
        #expect(previews.map(\.title) == ["Photo.jpg", "Notes.txt", "Hello"])
        #expect(previews.map { $0.image?.url } == [files.url(of: photo.token), nil, nil])
        let objectURL = try #require(files.objectURL(for: photo.token))
        let chosen = SharePreviewContent(
            item: items[1], chosen: .object(["title": .string("My notes"), "image": .string(objectURL)]), files: files)
        #expect(chosen.title == "My notes")
        #expect(chosen.image?.url == files.url(of: photo.token))
        let wiredImage = SharePreviewContent(item: items[2], chosen: .object(["image": wired(photo)]), files: files)
        #expect(wiredImage.title == "Hello")
        #expect(wiredImage.image?.url == files.url(of: photo.token))
        #expect(
            SharePreviewContent(item: items[2], chosen: .object(["image": .string("https://example.com/a.png")]), files: files).image == nil
        )
    }
}
