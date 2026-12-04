import SvelteNative
import SvelteNativeMaps
import SwiftUI

@main
struct BenchHostApp: App {
    private static let source = SvelteSource.bundle(Bundle.main.bundleURL.appending(path: "JavaScript/app.js"))

    init() {
        if ProcessInfo.processInfo.arguments.contains("-benchReset") {
            SvelteRuntime.clearStorage(SvelteRuntime.storageName(for: Self.source))
        }
    }

    var body: some Scene {
        WindowGroup {
            SvelteView(source: Self.source, components: SvelteMaps.components)
                .colorSchemeScope(.window)
        }
    }
}
