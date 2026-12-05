import Foundation
import Synchronization
import UniformTypeIdentifiers

nonisolated struct NativeFileInfo: Codable, Equatable, Sendable {
    let token: Int
    let name: String
    let type: String
    let size: Int
    let lastModified: Double

    var json: JSONValue {
        .object([
            "token": JSONValue(token), "name": .string(name), "type": .string(type), "size": JSONValue(size),
            "lastModified": .number(lastModified),
        ])
    }
}

nonisolated final class NativeFiles: Sendable {
    static let shared = NativeFiles()
    static let objectURLPrefix = "blob:sveltenative/"

    private struct Entry {
        let url: URL
        var holds = 0
    }

    private struct State {
        var next = 1
        var entries: [Int: Entry] = [:]
        var objectURLs: [String: Int] = [:]
    }

    let folder: URL
    private let state = Mutex(State())

    init(folder: URL = FileManager.default.temporaryDirectory.appending(path: "SvelteNative-Files", directoryHint: .isDirectory)) {
        self.folder = folder
        try? FileManager.default.removeItem(at: folder)
    }

    func add(copying source: URL, name: String? = nil, type: UTType? = nil) throws -> NativeFileInfo {
        let destination = try place(name ?? source.lastPathComponent)
        try FileManager.default.copyItem(at: source, to: destination)
        return register(destination, type: type)
    }

    func add(_ data: Data, name: String, type: String) throws -> NativeFileInfo {
        let destination = try place(Self.named(name, type: type))
        try data.write(to: destination)
        return register(destination, type: UTType(mimeType: type), mimeType: type)
    }

    func url(of token: Int) -> URL? {
        state.withLock { $0.entries[token]?.url }
    }

    func url(of token: Int, named name: String?, type: String) throws -> URL {
        guard let url = url(of: token) else { throw CocoaError(.fileNoSuchFile) }
        guard let wanted = name.map({ Self.named($0, type: type) }), Self.safe(wanted) != url.lastPathComponent else { return url }
        let copy = try place(wanted)
        try FileManager.default.copyItem(at: url, to: copy)
        return copy
    }

    func read(_ token: Int, from start: Int, to end: Int) -> Data? {
        guard let url = url(of: token), let handle = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? handle.close() }
        guard end > start else { return Data() }
        do {
            try handle.seek(toOffset: UInt64(max(0, start)))
            return try handle.read(upToCount: end - max(0, start)) ?? Data()
        } catch {
            return nil
        }
    }

    func retain(_ token: Int) {
        state.withLock { $0.entries[token]?.holds += 1 }
    }

    func release(_ token: Int) {
        let removed = state.withLock { state -> URL? in
            guard var entry = state.entries[token] else { return nil }
            entry.holds -= 1
            if entry.holds > 0 {
                state.entries[token] = entry
                return nil
            }
            state.entries[token] = nil
            return entry.url
        }
        if let removed { try? FileManager.default.removeItem(at: removed.deletingLastPathComponent()) }
    }

    func objectURL(for token: Int) -> String? {
        let url = Self.objectURLPrefix + UUID().uuidString.lowercased()
        let isKnown = state.withLock { state -> Bool in
            guard state.entries[token] != nil else { return false }
            state.objectURLs[url] = token
            state.entries[token]?.holds += 1
            return true
        }
        return isKnown ? url : nil
    }

    func revoke(_ url: String) {
        guard let token = state.withLock({ $0.objectURLs.removeValue(forKey: url) }) else { return }
        release(token)
    }

    func fileURL(forObjectURL url: String) -> URL? {
        state.withLock { state in state.objectURLs[url].flatMap { state.entries[$0]?.url } }
    }

    private static func named(_ name: String, type: String) -> String {
        guard URL(filePath: name).pathExtension.isEmpty, let suffix = UTType(mimeType: type)?.preferredFilenameExtension else {
            return name
        }
        return "\(name).\(suffix)"
    }

    private static func safe(_ name: String) -> String {
        let safe = name.replacing("/", with: "_").replacing(":", with: "_")
        return safe.isEmpty || safe == "." || safe == ".." ? "file" : safe
    }

    private func place(_ name: String) throws -> URL {
        let directory = folder.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory.appending(path: Self.safe(name), directoryHint: .notDirectory)
    }

    private func register(_ url: URL, type: UTType?, mimeType: String? = nil) -> NativeFileInfo {
        let values = try? url.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey])
        let resolved = type ?? UTType(filenameExtension: url.pathExtension)
        let token = state.withLock { state in
            let token = state.next
            state.next += 1
            state.entries[token] = Entry(url: url)
            return token
        }
        return NativeFileInfo(
            token: token, name: url.lastPathComponent, type: mimeType ?? resolved?.preferredMIMEType ?? "",
            size: values?.fileSize ?? 0, lastModified: ((values?.contentModificationDate ?? Date()).timeIntervalSince1970 * 1000).rounded())
    }
}

extension NativeFiles {
    nonisolated func install(into context: any ScriptContext) {
        let read = context.function { [self] context, arguments in
            let token = Int(arguments.argument(0, in: context).toInt32())
            let start = Int(arguments.argument(1, in: context).toInt32())
            let end = Int(arguments.argument(2, in: context).toInt32())
            guard let data = read(token, from: start, to: end) else { return context.null() }
            return context.bytes(data)
        }
        let retain = context.function { [self] context, arguments in
            retain(Int(arguments.argument(0, in: context).toInt32()))
            return context.undefined()
        }
        let release = context.function { [self] context, arguments in
            release(Int(arguments.argument(0, in: context).toInt32()))
            return context.undefined()
        }
        let store = context.function { [self] context, arguments in
            let bytes = arguments.argument(0, in: context)
            let type = arguments.argument(1, in: context).toString() ?? ""
            guard let data = bytes.bytes else {
                context.exception = context.error("The data must be a TypedArray.")
                return context.number(0)
            }
            do {
                return context.number(Double(try add(data, name: "blob", type: type).token))
            } catch {
                context.exception = context.error("The blob couldn't be saved: \(error.localizedDescription)")
                return context.number(0)
            }
        }
        let objectURL = context.function { [self] context, arguments in
            context.string(objectURL(for: Int(arguments.argument(0, in: context).toInt32())) ?? "")
        }
        let revoke = context.function { [self] context, arguments in
            revoke(arguments.argument(0, in: context).toString() ?? "")
            return context.undefined()
        }
        context.setGlobal("__nativeFileRead", read)
        context.setGlobal("__nativeFileRetain", retain)
        context.setGlobal("__nativeFileRelease", release)
        context.setGlobal("__nativeFileStore", store)
        context.setGlobal("__nativeObjectURL", objectURL)
        context.setGlobal("__nativeRevokeObjectURL", revoke)
    }
}
