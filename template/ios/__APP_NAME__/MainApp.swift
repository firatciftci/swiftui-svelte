import SvelteNative
import SwiftUI

@main
struct MainApp: App {
    private static var source: SvelteSource {
        #if DEBUG
            if let address = ProcessInfo.processInfo.environment["SVELTE_SOURCE"], let url = URL(string: address) {
                return .devServer(url)
            }
            #if targetEnvironment(simulator)
                return .devServer(URL(filePath: #filePath).deletingLastPathComponent().appending(path: "JavaScript/app.js"))
            #else
                return .devServer(Bundle.main.bundleURL.appending(path: "JavaScript/app.js"))
            #endif
        #else
            return .bundle(Bundle.main.bundleURL.appending(path: "JavaScript/app.js"))
        #endif
    }

    var body: some Scene {
        WindowGroup {
            SvelteView(source: Self.source)
                .colorSchemeScope(.window)
        }
    }
}

#if DEBUG
    #Preview {
        SvelteView(source: .devServer())
    }
#endif
