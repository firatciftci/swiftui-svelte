import SvelteNative
import SvelteNativeMaps
import SwiftUI

@main
struct BenchHostApp: App {
    private let source = SvelteSource.bundle(Bundle.main.bundleURL.appending(path: "JavaScript/app.js"))

    init() {
        if CommandLine.arguments.contains("-benchReset") {
            SvelteRuntime.clearStorage(SvelteRuntime.storageName(for: source))
        }
    }

    var body: some Scene {
        WindowGroup {
            SvelteView(source: source, components: SvelteMaps.components)
                .colorSchemeScope(.window)
        }
    }
}
