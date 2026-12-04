import Foundation

#if canImport(UIKit)
    import UIKit
#endif

@MainActor
enum SaveFilePicker {
    struct Options: Decodable {
        var suggestedName: String?
        var extensions: Array<String>?
    }

    struct Saved: Encodable {
        let token: Int
        let name: String
    }

    static var destinations: Dictionary<Int, URL> = [:]
    private static var isPicking = false
    private static var lastToken = 0

    static var module: NativeModule {
        NativeModule("fileSystem") {
            Function("showSaveFilePicker") { (options: Options?) async throws -> Saved in try await pick(options) }
            Function("write") { (token: Int, bytes: Data) async throws in try await write(bytes, to: destination(token)) }
            Function("read") { (token: Int) async throws -> Data in try await read(destination(token)) }
        }
    }

    static func fileName(_ options: Options?) -> String {
        let suggested = (options?.suggestedName ?? "").replacing("/", with: "-").trimmingCharacters(in: .whitespaces)
        let name = suggested.isEmpty ? "Untitled" : suggested
        guard URL(filePath: name).pathExtension.isEmpty,
            let first = options?.extensions?.first(where: { $0.hasPrefix(".") && $0.count > 1 })
        else { return name }
        return name + first
    }

    private static func destination(_ token: Int) throws -> URL {
        guard let url = destinations[token] else {
            throw NativeModuleError(code: "invalidHandle", message: "This file handle doesn't point at a saved file anymore.")
        }
        return url
    }

    static func pick(_ options: Options?, presenting present: (URL) async throws -> URL = present) async throws -> Saved {
        guard !isPicking else {
            throw NativeModuleError(code: "aborted", message: "A save dialog is already open.")
        }
        isPicking = true
        defer { isPicking = false }
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let placeholder = folder.appending(path: fileName(options))
        try Data().write(to: placeholder)
        let url = try await present(placeholder)
        lastToken += 1
        destinations = [lastToken: url]
        return Saved(token: lastToken, name: url.lastPathComponent)
    }

    private static func present(_ placeholder: URL) async throws -> URL {
        #if os(iOS) || os(visionOS)
            guard let presenter = BuiltInModules.topViewController(in: nil) else {
                throw NativeModuleError(code: "unavailable", message: "There's no window to show the save dialog in.")
            }
            let delegate = SaveDelegate()
            let url = try await withCheckedThrowingContinuation { continuation in
                delegate.continuation = continuation
                let controller = UIDocumentPickerViewController(forExporting: [placeholder], asCopy: false)
                controller.delegate = delegate
                presenter.present(controller, animated: true)
            }
            withExtendedLifetime(delegate) {}
            return url
        #else
            throw NativeModuleError(code: "unavailable", message: "showSaveFilePicker() isn't available on this platform.")
        #endif
    }

    @concurrent private static func write(_ data: Data, to url: URL) async throws {
        let isScoped = url.startAccessingSecurityScopedResource()
        defer { if isScoped { url.stopAccessingSecurityScopedResource() } }
        var coordination: NSError?
        var failure: (any Error)?
        NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &coordination) { target in
            do {
                try data.write(to: target, options: .atomic)
            } catch {
                failure = error
            }
        }
        if let error = failure ?? coordination { throw error }
    }

    @concurrent private static func read(_ url: URL) async throws -> Data {
        let isScoped = url.startAccessingSecurityScopedResource()
        defer { if isScoped { url.stopAccessingSecurityScopedResource() } }
        var coordination: NSError?
        var result: Result<Data, any Error>?
        NSFileCoordinator().coordinate(readingItemAt: url, options: .withoutChanges, error: &coordination) { source in
            result = Result { try Data(contentsOf: source) }
        }
        if let coordination { throw coordination }
        guard let result else { throw CocoaError(.fileReadUnknown) }
        return try result.get()
    }
}

#if os(iOS) || os(visionOS)
    @MainActor private final class SaveDelegate: NSObject, UIDocumentPickerDelegate {
        var continuation: CheckedContinuation<URL, any Error>?

        func documentPicker(_: UIDocumentPickerViewController, didPickDocumentsAt urls: Array<URL>) {
            if let url = urls.first {
                continuation?.resume(returning: url)
            } else {
                continuation?.resume(throwing: NativeModuleError(code: "aborted", message: "The save dialog closed without a location."))
            }
            continuation = nil
        }

        func documentPickerWasCancelled(_: UIDocumentPickerViewController) {
            continuation?.resume(throwing: NativeModuleError(code: "aborted", message: "The user canceled the save dialog."))
            continuation = nil
        }
    }
#endif
