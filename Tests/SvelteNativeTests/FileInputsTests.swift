import Foundation
import PhotosUI
import Testing
import UniformTypeIdentifiers

@testable import SvelteNative

struct FileInputsTests {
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
        let input = Node(id: 1, kind: .element, name: "input", text: "")
        #expect(FileTypes.diagnostics(for: input).isEmpty)
        input.setOwnAttributes([
            "type": .string("file"), "accept": .string("image/png, nope, ."), "data-loc": .string("src/App.svelte:3:5"),
        ])
        let diagnostics = FileTypes.diagnostics(for: input)
        #expect(diagnostics.map(\.value) == ["nope", "."])
        #expect(diagnostics.allSatisfy { $0.element == "input" && $0.attribute == "accept" && $0.location == "src/App.svelte:3:5" })
        #expect(diagnostics.first?.message.hasPrefix("A file input accepts \"nope\", which isn't a MIME type") == true)
    }

    @Test func opensThePhotoPickerOnlyForImagesAndVideos() {
        #expect(!FileInput.isMedia([]))
        #expect(FileInput.isMedia(["image/*"]))
        #expect(FileInput.isMedia(["image/png", "VIDEO/*"]))
        #expect(!FileInput.isMedia(["image/*", "application/pdf"]))
        #expect(!FileInput.isMedia([".jpg"]))
        #expect(FileInput.photoFilter(["image/*"]) == .images)
        #expect(FileInput.photoFilter(["video/mp4"]) == .videos)
        #expect(FileInput.photoFilter(["image/*", "video/*"]) == .any(of: [.images, .videos]))
        #expect(FileInput.encoding(["image/*"]) == .compatible)
        #expect(FileInput.encoding(["image/heic"]) == .current)
        #expect(FileInput.cameraTypes(["image/*", "video/*"]) == [UTType.image.identifier, UTType.movie.identifier])
    }

    @Test func showsThePickedFilesBesideTheButton() {
        let input = Node(id: 1, kind: .element, name: "input", text: "")
        #expect(FileInput.names(of: input).isEmpty)
        #expect(FileInput.summary([]) == "No file chosen")
        input.setOwnAttribute("files", .array([.object(["$blob": 3, "type": .string("text/csv"), "name": .string("Budget.csv")])]))
        #expect(FileInput.names(of: input) == ["Budget.csv"])
        #expect(FileInput.summary(["Budget.csv"]) == "Budget.csv")
        #expect(FileInput.summary(["a.txt", "b.txt", "c.txt"]) == "3 files")
    }

    @Test @MainActor func namesTheSavedFileFromTheSuggestionAndItsTypes() {
        #expect(SaveFilePicker.fileName(nil) == "Untitled")
        #expect(SaveFilePicker.fileName(.init(suggestedName: "Notes.txt", extensions: [".md"])) == "Notes.txt")
        #expect(SaveFilePicker.fileName(.init(suggestedName: "Notes", extensions: ["txt", ".md"])) == "Notes.md")
        #expect(SaveFilePicker.fileName(.init(suggestedName: "a/b", extensions: nil)) == "a-b")
    }

    @Test func copiesImportedFilesWithTheirNamesAndReportsTheOnesThatFail() throws {
        let files = NativeFiles(folder: FileManager.default.temporaryDirectory.appending(path: "FileInputsTests-\(UUID().uuidString)"))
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

@MainActor
@Suite(.serialized) struct SaveFilePickerTests {
    private func chosen(_ name: String) -> URL {
        FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString)-\(name)")
    }

    @Test func rejectsASecondPickerWhileOneIsOpenAndLetsTheFirstResolve() async throws {
        let first = chosen("first.txt")
        var release: CheckedContinuation<URL, any Error>?
        let pending = Task { @MainActor in
            try await SaveFilePicker.pick(nil) { _ in try await withCheckedThrowingContinuation { release = $0 } }
        }
        while release == nil { await Task.yield() }
        var second: NativeModuleError?
        do {
            _ = try await SaveFilePicker.pick(nil) { _ in self.chosen("second.txt") }
        } catch let error as NativeModuleError {
            second = error
        }
        #expect(second?.code == "aborted")
        release?.resume(returning: first)
        let saved = try await pending.value
        #expect(saved.name == first.lastPathComponent)
        #expect(SaveFilePicker.destinations.count == 1)
    }

    @Test func allowsAnotherPickerOnceTheFirstSettles() async throws {
        let one = try await SaveFilePicker.pick(nil) { _ in self.chosen("one.txt") }
        let two = try await SaveFilePicker.pick(nil) { _ in self.chosen("two.txt") }
        #expect(one.token != two.token)
    }

    @Test func keepsOnlyTheLatestSavedDestination() async throws {
        let one = try await SaveFilePicker.pick(nil) { _ in self.chosen("one.txt") }
        let two = try await SaveFilePicker.pick(nil) { _ in self.chosen("two.txt") }
        #expect(SaveFilePicker.destinations.keys.sorted() == [two.token])
        #expect(SaveFilePicker.destinations[one.token] == nil)
    }

    @Test func storesNothingWhenThePickerIsCanceled() async throws {
        let before = SaveFilePicker.destinations
        await #expect(throws: NativeModuleError.self) {
            _ = try await SaveFilePicker.pick(nil) { _ in throw NativeModuleError(code: "aborted", message: "canceled") }
        }
        #expect(SaveFilePicker.destinations == before)
    }
}
