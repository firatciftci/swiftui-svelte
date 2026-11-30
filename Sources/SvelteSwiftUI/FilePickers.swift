import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

enum FileTypes {
    static func accepted(_ value: JSONValue?) -> Array<UTType> {
        let types = names(value).compactMap(type)
        return types.isEmpty ? [.item] : types
    }

    static func names(_ value: JSONValue?) -> Array<String> {
        let items: Array<String> =
            switch value {
            case let .string(text): [text]
            case let .array(items): items.compactMap(\.string)
            default: []
            }
        return items.flatMap { $0.split(separator: ",") }.map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    }

    static func type(_ name: String) -> UTType? {
        let lowered = name.lowercased()
        if lowered.hasPrefix(".") { return UTType(filenameExtension: String(lowered.dropFirst())) }
        guard lowered.contains("/") else { return UTType(name) }
        switch lowered {
        case "*/*": return .item
        case "image/*": return .image
        case "video/*": return .movie
        case "audio/*": return .audio
        case "text/*": return .text
        case "font/*": return .font
        case "application/*": return .data
        default: return UTType(mimeType: lowered)
        }
    }

    static func diagnostics(for importer: Node) -> Array<Diagnostic> {
        names(importer.attributes["accept"]).filter { type($0) == nil }.map { name in
            Diagnostic(
                element: importer.name, attribute: "accept", value: name, location: importer.location,
                message:
                    "A <fileimporter> accepts \"\(name)\", which isn't a MIME type, file extension, or uniform type identifier this device knows, so the picker leaves it out."
            )
        }
    }

    static func exported(_ file: [String: JSONValue]) -> UTType {
        if let type = file["type"]?.string, !type.isEmpty, let declared = UTType(mimeType: type) { return declared }
        if let name = file["name"]?.string, let byExtension = UTType(filenameExtension: URL(filePath: name).pathExtension) {
            return byExtension
        }
        return .data
    }
}

enum PhotosOptions {
    static func filter(_ value: JSONValue?) -> PHPickerFilter? {
        let names: Array<String> =
            switch value {
            case let .string(name): [name]
            case let .array(items): items.compactMap(\.string)
            default: []
            }
        let filters = names.compactMap(filter)
        switch filters.count {
        case 0: return nil
        case 1: return filters[0]
        default: return .any(of: filters)
        }
    }

    static func filter(_ name: String) -> PHPickerFilter? {
        switch name {
        case "images": .images
        case "videos": .videos
        case "livePhotos": .livePhotos
        case "screenshots": .screenshots
        case "screenRecordings": .screenRecordings
        case "slomoVideos": .slomoVideos
        case "timelapseVideos": .timelapseVideos
        case "cinematicVideos": .cinematicVideos
        case "panoramas": .panoramas
        case "depthEffectPhotos": .depthEffectPhotos
        case "bursts": .bursts
        default: nil
        }
    }

    static func encoding(_ name: String?) -> PhotosPickerItem.EncodingDisambiguationPolicy {
        switch name {
        case "current": .current
        case "compatible": .compatible
        default: .automatic
        }
    }

    static func limit(_ value: JSONValue?) -> Int? {
        guard let count = value?.number else { return 1 }
        return count < 1 ? nil : Int(count)
    }
}

nonisolated struct ExportedFile: FileDocument {
    static var readableContentTypes: Array<UTType> { [.item] }
    static var writableContentTypes: Array<UTType> { [.item] }

    let url: URL
    let type: UTType
    let name: String?

    init(url: URL, type: UTType, name: String?) {
        self.url = url
        self.type = type
        self.name = name
    }

    init(configuration _: ReadConfiguration) throws {
        throw CocoaError(.fileReadUnsupportedScheme)
    }

    func fileWrapper(configuration _: WriteConfiguration) throws -> FileWrapper {
        try FileWrapper(url: url, options: .immediate)
    }
}

extension ExportedFile {
    @MainActor static func of(_ node: Node?, files: NativeFiles = .shared) -> ExportedFile? {
        guard case let .object(file)? = node?.attributes["file"], let token = file["$blob"]?.number,
            let url = files.url(of: Int(token))
        else { return nil }
        return ExportedFile(url: url, type: FileTypes.exported(file), name: node?.attributes["filename"]?.string ?? file["name"]?.string)
    }
}

private struct PickedItem: Transferable {
    let info: NativeFileInfo

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(importedContentType: .image) { try Self(received: $0) }
        FileRepresentation(importedContentType: .movie) { try Self(received: $0) }
        FileRepresentation(importedContentType: .data) { try Self(received: $0) }
    }

    init(received: ReceivedTransferredFile) throws {
        info = try NativeFiles.shared.add(copying: received.file)
    }
}

enum FileImports {
    nonisolated static func copy(
        _ urls: Array<URL>, into files: NativeFiles = .shared
    ) -> (files: Array<NativeFileInfo>, errors: Array<String>) {
        var copied: Array<NativeFileInfo> = []
        var errors: Array<String> = []
        for url in urls {
            let isScoped = url.startAccessingSecurityScopedResource()
            defer { if isScoped { url.stopAccessingSecurityScopedResource() } }
            var coordination: NSError?
            var failure: (any Error)?
            NSFileCoordinator().coordinate(readingItemAt: url, options: .withoutChanges, error: &coordination) { readable in
                do {
                    copied.append(try files.add(copying: readable, name: url.lastPathComponent))
                } catch {
                    failure = error
                }
            }
            if let error = failure ?? coordination {
                errors.append("\(url.lastPathComponent) couldn't be opened: \(error.localizedDescription)")
            }
        }
        return (copied, errors)
    }
}

struct FilePickers: ViewModifier {
    let importer: Node?
    let exporter: Node?
    let photos: Node?
    @Environment(SvelteRuntime.self) private var runtime
    @State private var closed: Set<Int> = []
    @State private var picked: Array<PhotosPickerItem> = []
    @State private var pickingPhotos: Set<Int> = []

    func body(content: Content) -> some View {
        let document = ExportedFile.of(exporter)
        content
            .fileImporter(
                isPresented: shown(importer),
                allowedContentTypes: FileTypes.accepted(importer?.attributes["accept"]),
                allowsMultipleSelection: importer?.attributes["multiple"]?.isTrue == true
            ) { result in
                imported(result, by: importer?.id)
            } onCancellation: {
                finish(importer?.id)
            }
            .fileExporter(
                isPresented: shown(exporter, isReady: document != nil),
                document: document,
                contentTypes: [document?.type ?? .data],
                defaultFilename: document?.name
            ) { result in
                exported(result, by: exporter?.id)
            } onCancellation: {
                finish(exporter?.id)
            }
            .photosPicker(
                isPresented: shown(photos, isPhotos: true),
                selection: selection(for: photos?.id),
                maxSelectionCount: PhotosOptions.limit(photos?.attributes["maxcount"]),
                selectionBehavior: .ordered,
                matching: PhotosOptions.filter(photos?.attributes["filter"]),
                preferredItemEncoding: PhotosOptions.encoding(photos?.attributes["encoding"]?.string)
            )
            .onChange(of: [importer?.id, exporter?.id, photos?.id]) { _, current in
                closed.formIntersection(current.compactMap(\.self))
            }
            #if DEBUG
                .onChange(of: importer.map(FileTypes.diagnostics) ?? [], initial: true) { _, diagnostics in
                    for diagnostic in diagnostics { runtime.store.diagnostics.report(diagnostic) }
                }
            #endif
    }

    private func shown(_ node: Node?, isReady: Bool = true, isPhotos: Bool = false) -> Binding<Bool> {
        Binding {
            guard let node, isReady else { return false }
            return !closed.contains(node.id)
        } set: { isPresented in
            guard !isPresented, let node, !closed.contains(node.id) else { return }
            closed.insert(node.id)
            if isPhotos { Task { @MainActor in finishUnlessPicking(node.id) } }
        }
    }

    private func selection(for id: Int?) -> Binding<Array<PhotosPickerItem>> {
        Binding {
            picked
        } set: { items in
            guard let id else { return }
            picked = []
            pickingPhotos.insert(id)
            Task { @MainActor in await load(items, by: id) }
        }
    }

    private func finishUnlessPicking(_ id: Int) {
        if !pickingPhotos.contains(id) { finish(id) }
    }

    private func load(_ items: Array<PhotosPickerItem>, by id: Int) async {
        var files: Array<NativeFileInfo> = []
        var errors: Array<String> = []
        for item in items {
            do {
                if let loaded = try await item.loadTransferable(type: PickedItem.self) { files.append(loaded.info) }
            } catch {
                errors.append("An item couldn't be loaded: \(error.localizedDescription)")
            }
        }
        deliver(files, errors, to: id)
        pickingPhotos.remove(id)
    }

    private func imported(_ result: Result<Array<URL>, any Error>, by id: Int?) {
        guard let id else { return }
        switch result {
        case let .success(urls):
            Task { @MainActor in
                let copied = await Task.detached { FileImports.copy(urls) }.value
                deliver(copied.files, copied.errors, to: id)
            }
        case let .failure(error):
            deliver([], [error.localizedDescription], to: id)
        }
    }

    private func exported(_ result: Result<URL, any Error>, by id: Int?) {
        guard let id else { return }
        switch result {
        case let .success(url): runtime.dispatch(id, "export", .string(url.lastPathComponent))
        case let .failure(error): runtime.dispatch(id, "error", .string(error.localizedDescription))
        }
        finish(id)
    }

    private func deliver(_ files: Array<NativeFileInfo>, _ errors: Array<String>, to id: Int) {
        for error in errors { runtime.dispatch(id, "error", .string(error)) }
        if !files.isEmpty { runtime.dispatch(id, "pick", argument: .files(files)) }
        finish(id)
    }

    private func finish(_ id: Int?) {
        guard let id else { return }
        runtime.dispatch(id, "presentedchange", .bool(false), waits: true)
    }
}
