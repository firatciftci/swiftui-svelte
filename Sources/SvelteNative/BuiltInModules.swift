import Foundation
import Security

#if canImport(UIKit)
    import UIKit
#elseif canImport(AppKit)
    import AppKit
#endif

@MainActor
enum BuiltInModules {
    static var all: Array<NativeModule> {
        [haptics, clipboard, share, links, secureStorage, files]
    }

    static func bundle(_ loaded: LoadedBundle) -> NativeModule {
        NativeModule("bundle") {
            Function("isUpdated") { () async -> Bool in await loaded.isUpdated() }
        }
    }

    struct ImpactOptions: Decodable {
        var style: String?
        var intensity: Double?
    }

    static var haptics: NativeModule {
        NativeModule("haptics") {
            Function("impact") { (options: ImpactOptions?) throws in
                let name = options?.style ?? "medium"
                guard ["light", "medium", "heavy", "soft", "rigid"].contains(name) else {
                    throw NativeModuleError(
                        code: "invalidArguments", message: "\(name) isn't an impact style. Use light, medium, heavy, soft, or rigid.")
                }
                #if os(iOS)
                    let style: UIImpactFeedbackGenerator.FeedbackStyle =
                        switch name {
                        case "light": .light
                        case "heavy": .heavy
                        case "soft": .soft
                        case "rigid": .rigid
                        default: .medium
                        }
                    UIImpactFeedbackGenerator(style: style).impactOccurred(intensity: min(max(options?.intensity ?? 1, 0), 1))
                #elseif os(macOS)
                    NSHapticFeedbackManager.defaultPerformer.perform(.generic, performanceTime: .now)
                #endif
            }
            Function("notification") { (type: String) throws in
                guard ["success", "warning", "error"].contains(type) else {
                    throw NativeModuleError(
                        code: "invalidArguments", message: "\(type) isn't a notification type. Use success, warning, or error.")
                }
                #if os(iOS)
                    let kind: UINotificationFeedbackGenerator.FeedbackType =
                        switch type {
                        case "warning": .warning
                        case "error": .error
                        default: .success
                        }
                    UINotificationFeedbackGenerator().notificationOccurred(kind)
                #elseif os(macOS)
                    NSHapticFeedbackManager.defaultPerformer.perform(.levelChange, performanceTime: .now)
                #endif
            }
            Function("selection") {
                #if os(iOS)
                    UISelectionFeedbackGenerator().selectionChanged()
                #elseif os(macOS)
                    NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
                #endif
            }
        }
    }

    static var clipboard: NativeModule {
        NativeModule("clipboard") {
            Function("readText") { () -> String? in
                #if os(macOS)
                    NSPasteboard.general.string(forType: .string)
                #else
                    UIPasteboard.general.string
                #endif
            }
            Function("writeText") { (text: String) in
                #if os(macOS)
                    NSPasteboard.general.clearContents()
                    NSPasteboard.general.setString(text, forType: .string)
                #else
                    UIPasteboard.general.string = text
                #endif
            }
            Function("hasText") { () -> Bool in
                #if os(macOS)
                    NSPasteboard.general.string(forType: .string) != nil
                #else
                    UIPasteboard.general.hasStrings
                #endif
            }
        }
    }

    struct ShareOptions: Decodable {
        var text: String?
        var url: String?
        var subject: String?
    }

    static var share: NativeModule {
        NativeModule("share") {
            Function("share") { (options: ShareOptions) -> Bool in
                let items: Array<Any> = [options.text as Any?, options.url.flatMap(URL.init(string:)) as Any?].compactMap(\.self)
                guard !items.isEmpty else {
                    throw NativeModuleError(code: "invalidArguments", message: "Pass text, a URL, or both to share.")
                }
                return await present(items, subject: options.subject)
            }
        }
    }

    private static func present(_ items: Array<Any>, subject: String?) async -> Bool {
        #if os(iOS) || os(visionOS)
            guard let presenter = topViewController() else { return false }
            return await withCheckedContinuation { continuation in
                let controller = UIActivityViewController(activityItems: items, applicationActivities: nil)
                if let subject { controller.setValue(subject, forKey: "subject") }
                controller.completionWithItemsHandler = { _, completed, _, _ in continuation.resume(returning: completed) }
                controller.popoverPresentationController?.sourceView = presenter.view
                controller.popoverPresentationController?.sourceRect = CGRect(
                    x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 0, height: 0)
                presenter.present(controller, animated: true)
            }
        #elseif os(macOS)
            guard let view = NSApp.keyWindow?.contentView else { return false }
            let picker = NSSharingServicePicker(items: items)
            picker.show(relativeTo: view.bounds, of: view, preferredEdge: .minY)
            return true
        #else
            return false
        #endif
    }

    #if os(iOS) || os(visionOS)
        private static func topViewController() -> UIViewController? {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            let window = scenes.flatMap(\.windows).first(where: \.isKeyWindow) ?? scenes.first?.windows.first
            var controller = window?.rootViewController
            while let presented = controller?.presentedViewController { controller = presented }
            return controller
        }
    #endif

    static var links: NativeModule {
        NativeModule("links") {
            Function("open") { (address: String) -> Bool in
                guard let url = URL(string: address), let scheme = url.scheme?.lowercased(),
                    ["http", "https", "mailto", "tel"].contains(scheme)
                else {
                    throw NativeModuleError(code: "invalidArguments", message: "\(address) isn't a web, mail, or phone link.")
                }
                #if os(macOS)
                    return NSWorkspace.shared.open(url)
                #else
                    return await UIApplication.shared.open(url)
                #endif
            }
            Function("canOpen") { (address: String) -> Bool in
                guard let url = URL(string: address) else { return false }
                #if os(macOS)
                    return NSWorkspace.shared.urlForApplication(toOpen: url) != nil
                #else
                    return UIApplication.shared.canOpenURL(url)
                #endif
            }
        }
    }

    static var secureStorage: NativeModule {
        NativeModule("secureStorage") {
            Function("get") { (key: String) async throws -> String? in try await Keychain.read(key) }
            Function("set") { (key: String, value: String) async throws in try await Keychain.write(value, for: key) }
            Function("delete") { (key: String) async throws in try await Keychain.delete(key) }
        }
    }

    static var files: NativeModule {
        NativeModule("files") {
            Function("readText") { (path: String) async throws -> String? in
                guard let data = try await AppFiles.read(path) else { return nil }
                guard let text = String(bytes: data, encoding: .utf8) else {
                    throw NativeModuleError(code: "notText", message: "\(path) isn't UTF-8 text. Read it with files.read instead.")
                }
                return text
            }
            Function("writeText") { (path: String, text: String) async throws in try await AppFiles.write(Data(text.utf8), to: path) }
            Function("read") { (path: String) async throws -> Data? in try await AppFiles.read(path) }
            Function("write") { (path: String, bytes: Data) async throws in try await AppFiles.write(bytes, to: path) }
            Function("delete") { (path: String) async throws in try await AppFiles.delete(path) }
            Function("exists") { (path: String) async throws -> Bool in try await AppFiles.exists(path) }
            Function("list") { (path: String?) async throws -> Array<String> in try await AppFiles.list(path) }
        }
    }
}

nonisolated enum AppFiles {
    static var root: URL {
        URL.applicationSupportDirectory.appending(path: "SvelteNative", directoryHint: .isDirectory)
    }

    static func url(for path: String) throws -> URL {
        let parts = path.split(separator: "/", omittingEmptySubsequences: true)
        guard !parts.isEmpty, !path.hasPrefix("/"), !parts.contains(where: { $0 == ".." || $0 == "." }) else {
            throw NativeModuleError(code: "invalidPath", message: "\(path) must be a relative path inside the app's files.")
        }
        var url = root
        for part in parts { url.append(path: String(part)) }
        return url
    }

    @concurrent static func read(_ path: String) async throws -> Data? {
        let url = try url(for: path)
        guard FileManager.default.fileExists(atPath: url.path(percentEncoded: false)) else { return nil }
        return try Data(contentsOf: url)
    }

    @concurrent static func write(_ data: Data, to path: String) async throws {
        let url = try url(for: path)
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
    }

    @concurrent static func delete(_ path: String) async throws {
        let url = try url(for: path)
        if FileManager.default.fileExists(atPath: url.path(percentEncoded: false)) { try FileManager.default.removeItem(at: url) }
    }

    @concurrent static func exists(_ path: String) async throws -> Bool {
        FileManager.default.fileExists(atPath: try url(for: path).path(percentEncoded: false))
    }

    @concurrent static func list(_ path: String?) async throws -> Array<String> {
        var url = root
        if let path, !path.isEmpty { url = try self.url(for: path) }
        let names = (try? FileManager.default.contentsOfDirectory(atPath: url.path(percentEncoded: false))) ?? []
        return names.sorted()
    }
}

nonisolated enum Keychain {
    private static var service: String {
        (Bundle.main.bundleIdentifier ?? "dev.sveltenative") + ".secureStorage"
    }

    private static func query(_ key: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: key]
    }

    @concurrent static func read(_ key: String) async throws -> String? {
        var query = query(key)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        if status == errSecItemNotFound { return nil }
        try check(status)
        return (item as? Data).flatMap { String(bytes: $0, encoding: .utf8) }
    }

    @concurrent static func write(_ value: String, for key: String) async throws {
        let data = Data(value.utf8)
        let status = SecItemUpdate(query(key) as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        if status == errSecItemNotFound {
            var item = query(key)
            item[kSecValueData as String] = data
            item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
            try check(SecItemAdd(item as CFDictionary, nil))
        } else {
            try check(status)
        }
    }

    @concurrent static func delete(_ key: String) async throws {
        let status = SecItemDelete(query(key) as CFDictionary)
        if status != errSecItemNotFound { try check(status) }
    }

    private static func check(_ status: OSStatus) throws {
        guard status != errSecSuccess else { return }
        let message = (SecCopyErrorMessageString(status, nil) as String?) ?? "Keychain error \(status)"
        throw NativeModuleError(code: "keychain", message: message)
    }
}
