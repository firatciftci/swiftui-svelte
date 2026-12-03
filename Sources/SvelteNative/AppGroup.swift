import Foundation
import Synchronization

nonisolated enum AppGroup {
    static let containers = Mutex<[String: URL]>([:])

    static func container(_ group: String) -> URL? {
        containers.withLock { $0[group] } ?? FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
    }

    static func library(_ group: String?) -> URL {
        guard let group, let container = container(group) else {
            return .libraryDirectory
        }
        return container.appending(path: "Library", directoryHint: .isDirectory)
    }

    static func resolve(_ group: String?, warnings: inout Array<String>) -> String? {
        guard let group else { return nil }
        guard container(group) != nil else {
            warnings.append(
                "The app group \(group) isn't in the app's entitlements, so storage, files, and the Keychain stay in the app's own container."
            )
            return nil
        }
        return group
    }
}
