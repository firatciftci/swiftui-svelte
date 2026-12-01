import Foundation

nonisolated enum AppGroup {
    static func library(_ group: String?) -> URL {
        guard let group, let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else {
            return .libraryDirectory
        }
        return container.appending(path: "Library", directoryHint: .isDirectory)
    }

    private static func isAvailable(_ group: String) -> Bool {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil
    }

    static func resolve(_ group: String?, warnings: inout Array<String>) -> String? {
        guard let group else { return nil }
        guard isAvailable(group) else {
            warnings.append(
                "The app group \(group) isn't in the app's entitlements, so storage, files, and the Keychain stay in the app's own container."
            )
            return nil
        }
        return group
    }
}
