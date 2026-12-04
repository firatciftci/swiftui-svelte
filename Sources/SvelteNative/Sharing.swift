import SwiftUI
import UniformTypeIdentifiers

nonisolated struct WiredBlob: Hashable, Sendable {
    let token: Int
    let type: String
    let name: String?
}

extension WiredBlob {
    nonisolated init?(_ value: JSONValue?) {
        guard case let .object(fields)? = value, let token = fields["$blob"]?.integer else { return nil }
        self.init(token: token, type: fields["type"]?.string ?? "", name: fields["name"]?.string)
    }
}

nonisolated struct SharedItem: Transferable, Sendable {
    enum Content: Hashable, Sendable {
        case text(String)
        case link(URL)
        case file(WiredBlob)
    }

    let content: Content
    let files: NativeFiles

    static func items(_ value: JSONValue?, files: NativeFiles = .shared) -> Array<Self> {
        switch value {
        case nil: []
        case let .array(values)?: values.compactMap { Self($0, files: files) }
        case let value?: [Self(value, files: files)].compactMap(\.self)
        }
    }

    init?(_ value: JSONValue, files: NativeFiles) {
        self.files = files
        if let blob = WiredBlob(value) {
            content = .file(blob)
        } else if case let .string(text) = value, !text.allSatisfy(\.isWhitespace), !Self.isScript(text) {
            let link = Self.linkSchemes.contains(Self.scheme(of: text) ?? "") ? URL(string: text) : nil
            content = link.map { .link($0) } ?? .text(text)
        } else {
            return nil
        }
    }

    private static let linkSchemes: Set<String> = ["http", "https", "mailto", "tel", "sms"]
    private static let scriptSchemes: Set<String> = ["javascript", "vbscript", "data"]

    private static func scheme(of text: String) -> String? {
        let stripped = String(
            String.UnicodeScalarView(
                text.unicodeScalars.drop { $0.value <= 0x20 }.filter { !["\t", "\n", "\r"].contains($0) }))
        guard let colon = stripped.firstIndex(of: ":"), let first = stripped.first, first.isASCII, first.isLetter else { return nil }
        let scheme = stripped[..<colon]
        return scheme.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || "+.-".contains($0)) } ? scheme.lowercased() : nil
    }

    private static func isScript(_ text: String) -> Bool {
        scriptSchemes.contains(scheme(of: text) ?? "")
    }

    var title: String {
        switch content {
        case let .text(text): text
        case let .link(url): url.absoluteString
        case let .file(blob): blob.name ?? files.url(of: blob.token)?.lastPathComponent ?? ""
        }
    }

    var isText: Bool {
        if case .text = content { true } else { false }
    }

    func url() throws -> URL {
        switch content {
        case .text: throw CocoaError(.fileReadUnsupportedScheme)
        case let .link(url): url
        case let .file(blob): try files.url(of: blob.token, named: blob.name, type: blob.type)
        }
    }

    static var transferRepresentation: some TransferRepresentation {
        ProxyRepresentation { (item: Self) in item.title }.exportingCondition(\.isText)
        ProxyRepresentation { (item: Self) in try item.url() }.exportingCondition { !$0.isText }
    }
}

nonisolated struct SharedImage: Transferable, Sendable {
    let url: URL

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(exportedContentType: .image) { SentTransferredFile($0.url) }
    }
}

nonisolated struct PicturedItem: Transferable, Sendable {
    let item: SharedItem
    let title: String
    let image: SharedImage

    static var transferRepresentation: some TransferRepresentation {
        ProxyRepresentation(exporting: \.item)
    }
}

nonisolated struct SharePreviewContent {
    let title: String
    let image: SharedImage?

    init(item: SharedItem, chosen: JSONValue?, files: NativeFiles = .shared) {
        guard case let .object(fields)? = chosen else {
            title = item.title
            image = Self.image(of: item, files: files)
            return
        }
        title = fields["title"]?.string ?? item.title
        image = Self.image(fields["image"], files: files) ?? Self.image(of: item, files: files)
    }

    private static func image(of item: SharedItem, files: NativeFiles) -> SharedImage? {
        guard case let .file(blob) = item.content, let url = files.url(of: blob.token),
            (UTType(mimeType: blob.type) ?? UTType(filenameExtension: url.pathExtension))?.conforms(to: .image) == true
        else { return nil }
        return SharedImage(url: url)
    }

    private static func image(_ value: JSONValue?, files: NativeFiles) -> SharedImage? {
        if let blob = WiredBlob(value) { return files.url(of: blob.token).map(SharedImage.init) }
        guard let text = value?.string else { return nil }
        let url = text.hasPrefix(NativeFiles.objectURLPrefix) ? files.fileURL(forObjectURL: text) : URL(string: text)
        return url.flatMap { $0.isFileURL ? SharedImage(url: $0) : nil }
    }
}

struct ShareElement: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        let items = SharedItem.items(attributes["item"])
        let chosen = items.count == 1 ? attributes["preview"] : nil
        Group { shareLink(items, chosen: chosen) }.disabled(items.isEmpty)
    }

    @ViewBuilder private func shareLink(_ items: Array<SharedItem>, chosen: JSONValue?) -> some View {
        let pictured = items.compactMap { item in
            let preview = SharePreviewContent(item: item, chosen: chosen)
            return preview.image.map { PicturedItem(item: item, title: preview.title, image: $0) }
        }
        if chosen == nil, items.count == 1, let item = items.first, item.isText {
            share(item.title)
        } else if chosen == nil, items.count == 1, case let .link(url)? = items.first?.content {
            share(url)
        } else if !items.isEmpty, pictured.count == items.count {
            share(pictured) { SharePreview($0.title, image: $0.image) }
        } else {
            share(items) { SharePreview(SharePreviewContent(item: $0, chosen: chosen).title) }
        }
    }

    private var subject: Text? { node.attributes["subject"]?.string.map { Text($0) } }
    private var message: Text? { node.attributes["message"]?.string.map { Text($0) } }
    private var hasLabel: Bool { node.attributes["title"] != nil || !node.renderedChildren.isEmpty }

    @ViewBuilder private func share(_ item: String) -> some View {
        if hasLabel {
            ShareLink(item: item, subject: subject, message: message) { label }
        } else {
            ShareLink(item: item, subject: subject, message: message)
        }
    }

    @ViewBuilder private func share(_ item: URL) -> some View {
        if hasLabel {
            ShareLink(item: item, subject: subject, message: message) { label }
        } else {
            ShareLink(item: item, subject: subject, message: message)
        }
    }

    @ViewBuilder private func share<Item: Transferable, Image: Transferable, Icon: Transferable>(
        _ items: Array<Item>, preview: @escaping (Item) -> SharePreview<Image, Icon>
    ) -> some View {
        if hasLabel {
            ShareLink(items: items, subject: subject, message: message, preview: preview) { label }
        } else {
            ShareLink(items: items, subject: subject, message: message, preview: preview)
        }
    }

    @ViewBuilder private var label: some View {
        if let title = node.attributes["title"]?.string {
            Label(title, systemImage: "square.and.arrow.up")
        } else {
            Children(node: node)
        }
    }
}
