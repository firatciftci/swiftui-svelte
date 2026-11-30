import Foundation
import PhotosUI
import Testing
import UniformTypeIdentifiers

@testable import SvelteSwiftUI

struct FilePickersTests {
    @Test func readsAcceptAsMIMETypesExtensionsAndIdentifiers() {
        #expect(FileTypes.accepted(nil) == [.item])
        #expect(FileTypes.accepted(.string("")) == [.item])
        #expect(FileTypes.accepted(.string("application/pdf, .CSV ,public.json")) == [.pdf, .commaSeparatedText, .json])
        #expect(
            FileTypes.accepted(.array([.string("image/*"), .string("video/*"), .string("audio/*"), .string("text/*"), .string("*/*")]))
                == [.image, .movie, .audio, .text, .item])
        #expect(FileTypes.accepted(.array([.string("image/png"), .number(3)])) == [.png])
    }

    @Test func warnsAboutAcceptedTypesThatTheDeviceDoesNotKnow() {
        let importer = Node(id: 1, kind: .element, name: "fileimporter", text: "")
        #expect(FileTypes.diagnostics(for: importer).isEmpty)
        importer.setOwnAttributes(["accept": .string("image/png, nope, ."), "data-loc": .string("src/App.svelte:3:5")])
        let diagnostics = FileTypes.diagnostics(for: importer)
        #expect(diagnostics.map(\.value) == ["nope", "."])
        #expect(diagnostics.allSatisfy { $0.element == "fileimporter" && $0.attribute == "accept" && $0.location == "src/App.svelte:3:5" })
        #expect(diagnostics.first?.message.hasPrefix("A <fileimporter> accepts \"nope\", which isn't a MIME type") == true)
    }

    @Test func picksTheExportedTypeFromTheBlobTypeThenTheName() {
        #expect(FileTypes.exported(WiredBlob(token: 1, type: "application/pdf", name: nil)) == .pdf)
        #expect(FileTypes.exported(WiredBlob(token: 1, type: "", name: "notes.txt")) == .plainText)
        #expect(FileTypes.exported(WiredBlob(token: 1, type: "x/unknown-thing", name: "data")).conforms(to: .data))
        #expect(FileTypes.exported(WiredBlob(token: 1, type: "", name: nil)) == .data)
    }

    @Test func exportsTheFileThatTheAttributeRefersTo() throws {
        let files = NativeFiles(folder: FileManager.default.temporaryDirectory.appending(path: "FilePickersTests-\(UUID().uuidString)"))
        let info = try files.add(Data("hi".utf8), name: "blob", type: "text/plain")
        let node = Node(id: 1, kind: .element, name: "fileexporter", text: "")
        #expect(ExportedFile.of(node, files: files) == nil)
        node.setOwnAttribute(
            "file", .object(["$blob": JSONValue(info.token), "type": .string("text/plain"), "name": .string("notes.txt")]))
        let named = try #require(ExportedFile.of(node, files: files))
        #expect(named.url == files.url(of: info.token))
        #expect(named.type == .plainText)
        #expect(named.name == "notes.txt")
        node.setOwnAttribute("filename", .string("Renamed.txt"))
        #expect(ExportedFile.of(node, files: files)?.name == "Renamed.txt")
        node.setOwnAttribute("file", .object(["$blob": JSONValue(999), "type": .string("")]))
        #expect(ExportedFile.of(node, files: files) == nil)
    }

    @Test func readsPhotosPickerOptions() {
        #expect(PhotosOptions.filter(nil) == nil)
        #expect(PhotosOptions.filter(.string("images")) == .images)
        #expect(PhotosOptions.filter(.array([.string("videos"), .string("nope")])) == .videos)
        #expect(PhotosOptions.filter(.array([.string("images"), .string("screenshots")])) == .any(of: [.images, .screenshots]))
        #expect(PhotosOptions.limit(nil) == 1)
        #expect(PhotosOptions.limit(.number(3)) == 3)
        #expect(PhotosOptions.limit(.number(0)) == nil)
        #expect(PhotosOptions.encoding("compatible") == .compatible)
        #expect(PhotosOptions.encoding("current") == .current)
        #expect(PhotosOptions.encoding(nil) == .automatic)
    }

    @Test func copiesImportedFilesWithTheirNamesAndReportsTheOnesThatFail() throws {
        let files = NativeFiles(folder: FileManager.default.temporaryDirectory.appending(path: "FilePickersTests-\(UUID().uuidString)"))
        let source = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString)/Budget.csv")
        try FileManager.default.createDirectory(at: source.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data("a,b".utf8).write(to: source)
        defer { try? FileManager.default.removeItem(at: source.deletingLastPathComponent()) }
        let missing = source.deletingLastPathComponent().appending(path: "Missing.csv")
        let result = FileImports.copy([source, missing], into: files)
        #expect(result.files.map(\.name) == ["Budget.csv"])
        #expect(result.files.first?.type == "text/csv")
        #expect(result.files.first.flatMap { files.read($0.token, from: 0, to: 3) } == Data("a,b".utf8))
        #expect(result.errors.count == 1)
        #expect(result.errors.first?.hasPrefix("Missing.csv couldn't be opened:") == true)
    }
}
