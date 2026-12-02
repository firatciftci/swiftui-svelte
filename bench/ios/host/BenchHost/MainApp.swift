import SvelteNative
import SwiftUI

@main
struct BenchHostApp: App {
    var body: some Scene {
        WindowGroup {
            SvelteView(source: .bundle(Bundle.main.bundleURL.appending(path: "JavaScript/app.js")))
                .colorSchemeScope(.window)
        }
    }
}
