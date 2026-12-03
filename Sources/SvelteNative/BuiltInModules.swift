import Foundation
import LocalAuthentication
import Security

#if canImport(UIKit)
    import UIKit
#elseif canImport(AppKit)
    import AppKit
#endif

@MainActor
enum BuiltInModules {
    static func all(group: String?) -> Array<NativeModule> {
        [haptics, clipboard, links, secureStorage(group), files(group), SaveFilePicker.module]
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
            Function("readText") { () throws -> String? in try Clipboard.read() }
            Function("writeText") { (text: String) in Clipboard.write(text) }
            Function("hasText") { () -> Bool in Clipboard.hasText }
        }
    }

    struct ShareOptions: Decodable {
        var text: String?
        var url: String?
        var subject: String?
    }

    static func share(_ windows: HostWindows) -> NativeModule {
        NativeModule("share") {
            Function("share") { (options: ShareOptions) -> Bool in
                let items: Array<Any> = [options.text as Any?, options.url.flatMap(URL.init(string:)) as Any?].compactMap(\.self)
                guard !items.isEmpty else {
                    throw NativeModuleError(code: "invalidArguments", message: "Pass text, a URL, or both to share.")
                }
                return await present(items, subject: options.subject, from: windows.presenting)
            }
        }
    }

    private static func present(_ items: Array<Any>, subject: String?, from window: HostWindow?) async -> Bool {
        #if os(iOS) || os(visionOS)
            guard let presenter = topViewController(in: window) else { return false }
            return await withCheckedContinuation { continuation in
                let sources = items.map { ShareItemSource($0, subject: subject) }
                let controller = UIActivityViewController(activityItems: sources, applicationActivities: nil)
                controller.completionWithItemsHandler = { _, completed, _, _ in continuation.resume(returning: completed) }
                controller.popoverPresentationController?.sourceView = presenter.view
                controller.popoverPresentationController?.sourceRect = CGRect(
                    x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 0, height: 0)
                presenter.present(controller, animated: true)
            }
        #elseif os(macOS)
            guard let view = (window ?? NSApp.keyWindow)?.contentView else { return false }
            let picker = NSSharingServicePicker(items: items)
            let outcome = ShareOutcome(subject: subject)
            picker.delegate = outcome
            async let completed = outcome.wait()
            picker.show(relativeTo: view.bounds, of: view, preferredEdge: .minY)
            return await completed
        #else
            return false
        #endif
    }

    #if os(iOS) || os(visionOS)
        static func topViewController(in window: UIWindow?) -> UIViewController? {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            let fallback = scenes.flatMap(\.windows).first(where: \.isKeyWindow) ?? scenes.first?.windows.first
            var controller = (window ?? fallback)?.rootViewController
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

    static func secureStorage(_ group: String?) -> NativeModule {
        NativeModule("secureStorage") {
            Function("get") { (key: String, prompt: String?) async throws -> String? in
                try await Keychain.read(key, prompt: prompt, group: group)
            }
            Function("set") { (key: String, value: String, access: Keychain.Access?) async throws in
                try await Keychain.write(value, for: key, access: access ?? .standard, group: group)
            }
            Function("delete") { (key: String) async throws in try await Keychain.delete(key, group: group) }
        }
    }

    static func files(_ group: String?) -> NativeModule {
        NativeModule("files") {
            Function("readText") { (path: String) async throws -> String? in
                guard let data = try await AppFiles.read(path, in: group) else { return nil }
                guard let text = String(bytes: data, encoding: .utf8) else {
                    throw NativeModuleError(code: "notText", message: "\(path) isn't UTF-8 text. Read it with files.read instead.")
                }
                return text
            }
            Function("writeText") { (path: String, text: String) async throws in
                try await AppFiles.write(Data(text.utf8), to: path, in: group)
            }
            Function("read") { (path: String) async throws -> Data? in try await AppFiles.read(path, in: group) }
            Function("write") { (path: String, bytes: Data) async throws in try await AppFiles.write(bytes, to: path, in: group) }
            Function("delete") { (path: String) async throws in try await AppFiles.delete(path, in: group) }
            Function("exists") { (path: String) async throws -> Bool in try await AppFiles.exists(path, in: group) }
            Function("list") { (path: String?) async throws -> Array<String> in try await AppFiles.list(path, in: group) }
        }
    }
}

nonisolated enum AppFiles {
    static func root(_ group: String?) -> URL {
        AppGroup.library(group).appending(path: "Application Support/SvelteNative", directoryHint: .isDirectory)
    }

    static func url(for path: String, in group: String? = nil) throws -> URL {
        let parts = path.split(separator: "/", omittingEmptySubsequences: true)
        guard !parts.isEmpty, !path.hasPrefix("/"), !parts.contains(where: { $0 == ".." || $0 == "." }) else {
            throw NativeModuleError(code: "invalidPath", message: "\(path) must be a relative path inside the app's files.")
        }
        var url = root(group)
        for part in parts { url.append(path: String(part)) }
        return url
    }

    @concurrent static func read(_ path: String, in group: String? = nil) async throws -> Data? {
        let url = try url(for: path, in: group)
        guard FileManager.default.fileExists(atPath: url.path(percentEncoded: false)) else { return nil }
        return try Data(contentsOf: url)
    }

    @concurrent static func write(_ data: Data, to path: String, in group: String? = nil) async throws {
        let url = try url(for: path, in: group)
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
    }

    @concurrent static func delete(_ path: String, in group: String? = nil) async throws {
        let url = try url(for: path, in: group)
        if FileManager.default.fileExists(atPath: url.path(percentEncoded: false)) { try FileManager.default.removeItem(at: url) }
    }

    @concurrent static func exists(_ path: String, in group: String? = nil) async throws -> Bool {
        FileManager.default.fileExists(atPath: try url(for: path, in: group).path(percentEncoded: false))
    }

    @concurrent static func list(_ path: String?, in group: String? = nil) async throws -> Array<String> {
        var url = root(group)
        if let path, !path.isEmpty { url = try self.url(for: path, in: group) }
        let names = (try? FileManager.default.contentsOfDirectory(atPath: url.path(percentEncoded: false))) ?? []
        return names.sorted()
    }
}

nonisolated enum Keychain {
    static func query(_ key: String, group: String? = nil) -> [String: Any] {
        var query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: (group ?? Bundle.main.bundleIdentifier ?? "dev.sveltenative") + ".secureStorage",
            kSecAttrAccount as String: key,
        ]
        if let group { query[kSecAttrAccessGroup as String] = group }
        return query
    }

    enum Access: String, Codable, Sendable {
        case standard
        case biometry
    }

    private static let biometryMarker = Data("biometry".utf8)

    @concurrent static func read(
        _ key: String, prompt: String? = nil, context: LAContext = LAContext(), group: String? = nil
    ) async throws -> String? {
        var lookup = query(key, group: group)
        lookup[kSecReturnAttributes as String] = true
        var found: CFTypeRef?
        let status = SecItemCopyMatching(lookup as CFDictionary, &found)
        if status == errSecItemNotFound { return nil }
        try check(status)
        var query = query(key, group: group)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        if (found as? [String: Any])?[kSecAttrGeneric as String] as? Data == biometryMarker {
            try await authenticate(context, reason: prompt ?? "Confirm it's you to unlock your saved information.")
            query[kSecUseAuthenticationContext as String] = context
        }
        var item: CFTypeRef?
        let read = SecItemCopyMatching(query as CFDictionary, &item)
        if read == errSecItemNotFound { return nil }
        try check(read)
        guard let data = item as? Data, let value = String(bytes: data, encoding: .utf8) else {
            throw NativeModuleError(code: "keychain", message: "The value stored for \(key) isn't UTF-8 text.")
        }
        return value
    }

    @concurrent static func write(_ value: String, for key: String, access: Access = .standard, group: String? = nil) async throws {
        try await delete(key, group: group)
        var item = query(key, group: group)
        item[kSecValueData as String] = Data(value.utf8)
        switch access {
        case .standard:
            item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        case .biometry:
            var error: Unmanaged<CFError>?
            guard
                let control = SecAccessControlCreateWithFlags(
                    nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, .biometryCurrentSet, &error)
            else {
                let reason = error?.takeRetainedValue().localizedDescription ?? "unknown error"
                throw NativeModuleError(code: "keychain", message: "The biometry access control couldn't be created: \(reason)")
            }
            item[kSecAttrAccessControl as String] = control
            item[kSecAttrGeneric as String] = biometryMarker
        }
        try check(SecItemAdd(item as CFDictionary, nil))
    }

    @concurrent static func delete(_ key: String, group: String? = nil) async throws {
        let status = SecItemDelete(query(key, group: group) as CFDictionary)
        if status != errSecItemNotFound { try check(status) }
    }

    private static func authenticate(_ context: LAContext, reason: String) async throws {
        context.localizedFallbackTitle = ""
        do {
            _ = try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason)
        } catch let error as LAError {
            switch error.code {
            case .userCancel, .appCancel, .systemCancel:
                throw NativeModuleError(code: "canceled", message: "The user canceled the authentication.")
            case .biometryNotAvailable, .biometryNotEnrolled, .biometryLockout:
                throw NativeModuleError(code: "biometryUnavailable", message: error.localizedDescription)
            default:
                throw NativeModuleError(code: "authenticationFailed", message: error.localizedDescription)
            }
        }
    }

    private static func check(_ status: OSStatus) throws {
        guard status != errSecSuccess else { return }
        if status == errSecUserCanceled {
            throw NativeModuleError(code: "canceled", message: "The user canceled the authentication.")
        }
        if status == errSecAuthFailed {
            throw NativeModuleError(code: "authenticationFailed", message: "The authentication failed.")
        }
        let message = (SecCopyErrorMessageString(status, nil) as String?) ?? "Keychain error \(status)"
        throw NativeModuleError(code: "keychain", message: message)
    }
}

enum Clipboard {
    static func read() throws -> String? {
        #if os(macOS)
            return NSPasteboard.general.string(forType: .string)
        #else
            let pasteboard = UIPasteboard.general
            if let text = pasteboard.string { return text }
            guard !pasteboard.hasStrings else {
                throw NativeModuleError(code: "notAllowed", message: "The system didn't allow the app to read the clipboard.")
            }
            return nil
        #endif
    }

    static func write(_ text: String) {
        #if os(macOS)
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(text, forType: .string)
        #else
            UIPasteboard.general.string = text
        #endif
    }

    static var hasText: Bool {
        #if os(macOS)
            NSPasteboard.general.string(forType: .string) != nil
        #else
            UIPasteboard.general.hasStrings
        #endif
    }
}
