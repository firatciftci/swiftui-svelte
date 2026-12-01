import Foundation

nonisolated public struct SvelteSource: Hashable, Sendable {
    let url: URL
    let isDevServer: Bool

    public static func bundle(_ url: URL) -> Self {
        Self(url: url, isDevServer: false)
    }

    #if DEBUG
        public static func devServer(_ url: URL) -> Self {
            Self(url: url, isDevServer: true)
        }

        public static func devServer(port: Int = 5173, file: String = "app.js") -> Self {
            devServer(URL(string: "http://localhost:\(port)/\(file)") ?? URL(filePath: file))
        }
    #endif
}
