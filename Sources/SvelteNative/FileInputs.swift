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

    static func diagnostics(for input: Node) -> Array<Diagnostic> {
        names(input.attributes["accept"]).filter { type($0) == nil }.map { name in
            Diagnostic(
                element: input.name, attribute: "accept", value: name, location: input.location,
                message:
                    "A file input accepts \"\(name)\", which isn't a MIME type, file extension, or uniform type identifier this device knows, so the picker leaves it out."
            )
        }
    }
}

enum FileInput {
    static func names(of node: Node) -> Array<String> {
        guard case let .array(files)? = node.attributes["files"] else { return [] }
        return files.compactMap { file in
            if case let .object(fields) = file { fields["name"]?.string } else { nil }
        }
    }

    static func isMedia(_ accept: Array<String>) -> Bool {
        !accept.isEmpty && accept.allSatisfy { isImage($0) || isVideo($0) }
    }

    static func photoFilter(_ accept: Array<String>) -> PHPickerFilter {
        let images = accept.contains(where: isImage)
        let videos = accept.contains(where: isVideo)
        if images, videos { return .any(of: [.images, .videos]) }
        return videos ? .videos : .images
    }

    static func encoding(_ accept: Array<String>) -> PhotosPickerItem.EncodingDisambiguationPolicy {
        accept.contains { ["image/heic", "image/heif"].contains($0.lowercased()) } ? .current : .compatible
    }

    static func cameraTypes(_ accept: Array<String>) -> Array<String> {
        var types: Array<String> = []
        if accept.contains(where: isImage) { types.append(UTType.image.identifier) }
        if accept.contains(where: isVideo) { types.append(UTType.movie.identifier) }
        return types
    }

    static func summary(_ names: Array<String>) -> String {
        switch names.count {
        case 0: String(localized: "No file chosen", bundle: .module)
        case 1: names[0]
        default: String(localized: "\(names.count) files", bundle: .module)
        }
    }

    private static func isImage(_ type: String) -> Bool { type.lowercased().hasPrefix("image/") }

    private static func isVideo(_ type: String) -> Bool { type.lowercased().hasPrefix("video/") }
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

struct FileInputControl: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var picker: Picker?
    @State private var isLoadingPhotos = false

    enum Picker {
        case documents, photos, camera
    }

    var body: some View {
        let accept = FileTypes.names(node.attributes["accept"])
        let isMultiple = node.attributes["multiple"]?.isTrue == true
        HStack(spacing: 8) {
            Button(isMultiple ? String(localized: "Choose Files", bundle: .module) : String(localized: "Choose File", bundle: .module)) {
                present(accept)
            }
            .buttonStyle(.bordered)
            Text(FileInput.summary(FileInput.names(of: node)))
                .foregroundStyle(.secondary)
                .lineLimit(1)
                .truncationMode(.middle)
        }
        .fileImporter(
            isPresented: shown(.documents),
            allowedContentTypes: FileTypes.accepted(node.attributes["accept"]),
            allowsMultipleSelection: isMultiple
        ) { result in
            imported(result)
        } onCancellation: {
            canceled()
        }
        .photosPicker(
            isPresented: shown(.photos),
            selection: selection,
            maxSelectionCount: isMultiple ? nil : 1,
            selectionBehavior: .ordered,
            matching: FileInput.photoFilter(accept),
            preferredItemEncoding: FileInput.encoding(accept)
        )
        #if os(iOS)
            .fullScreenCover(isPresented: shown(.camera)) {
                CameraPicker(
                    types: FileInput.cameraTypes(accept), isFront: node.attributes["capture"]?.string == "user",
                    finish: captured
                )
                .ignoresSafeArea()
            }
        #endif
        .onChange(of: node.pickerRequest) { present(accept) }
        #if DEBUG
            .onChange(of: FileTypes.diagnostics(for: node), initial: true) { _, diagnostics in
                for diagnostic in diagnostics { runtime.store.diagnostics.report(diagnostic) }
            }
        #endif
    }

    private func present(_ accept: Array<String>) {
        guard FileInput.isMedia(accept) else {
            picker = .documents
            return
        }
        #if os(iOS)
            if node.attributes["capture"].map({ $0 != .bool(false) }) == true, UIImagePickerController.isSourceTypeAvailable(.camera) {
                picker = .camera
                return
            }
        #endif
        picker = .photos
    }

    private func shown(_ kind: Picker) -> Binding<Bool> {
        Binding {
            picker == kind
        } set: { isPresented in
            guard !isPresented, picker == kind else { return }
            picker = nil
            if kind == .photos { Task { @MainActor in if !isLoadingPhotos { canceled() } } }
        }
    }

    private var selection: Binding<Array<PhotosPickerItem>> {
        Binding {
            []
        } set: { items in
            isLoadingPhotos = true
            Task { @MainActor in await load(items) }
        }
    }

    private func load(_ items: Array<PhotosPickerItem>) async {
        var files: Array<NativeFileInfo> = []
        for item in items {
            do {
                if let loaded = try await item.loadTransferable(type: PickedItem.self) { files.append(loaded.info) }
            } catch {
                Diagnostics.logger.warning("A picked item couldn't be loaded: \(error.localizedDescription, privacy: .public)")
            }
        }
        isLoadingPhotos = false
        deliver(files)
    }

    private func imported(_ result: Result<Array<URL>, any Error>) {
        switch result {
        case let .success(urls):
            Task { @MainActor in
                let copied = await Task.detached { FileImports.copy(urls) }.value
                for error in copied.errors { Diagnostics.logger.warning("\(error, privacy: .public)") }
                deliver(copied.files)
            }
        case let .failure(error):
            Diagnostics.logger.warning("The file picker failed: \(error.localizedDescription, privacy: .public)")
            canceled()
        }
    }

    private func captured(_ file: NativeFileInfo?) {
        picker = nil
        if let file { deliver([file]) } else { canceled() }
    }

    private func deliver(_ files: Array<NativeFileInfo>) {
        guard !files.isEmpty else {
            canceled()
            return
        }
        node.setOwnAttribute("files", .array(files.map(\.json)))
        for event in ["input", "change"] { runtime.dispatch(node.id, event, argument: .files(files)) }
    }

    private func canceled() {
        runtime.dispatch(node.id, "cancel")
    }
}

#if os(iOS)
    private struct CameraPicker: UIViewControllerRepresentable {
        let types: Array<String>
        let isFront: Bool
        let finish: @MainActor (NativeFileInfo?) -> Void

        func makeCoordinator() -> Coordinator { Coordinator(finish: finish) }

        func makeUIViewController(context: Context) -> UIImagePickerController {
            let controller = UIImagePickerController()
            controller.sourceType = .camera
            controller.mediaTypes = types
            if isFront, UIImagePickerController.isCameraDeviceAvailable(.front) { controller.cameraDevice = .front }
            controller.delegate = context.coordinator
            return controller
        }

        func updateUIViewController(_: UIImagePickerController, context _: Context) {}

        @MainActor final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
            let finish: @MainActor (NativeFileInfo?) -> Void

            init(finish: @escaping @MainActor (NativeFileInfo?) -> Void) {
                self.finish = finish
            }

            func imagePickerController(
                _: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
            ) {
                if let movie = info[.mediaURL] as? URL {
                    finish(try? NativeFiles.shared.add(copying: movie))
                } else if let image = info[.originalImage] as? UIImage, let data = image.jpegData(compressionQuality: 0.9) {
                    finish(try? NativeFiles.shared.add(data, name: "image.jpg", type: "image/jpeg"))
                } else {
                    finish(nil)
                }
            }

            func imagePickerControllerDidCancel(_: UIImagePickerController) {
                finish(nil)
            }
        }
    }
#endif
