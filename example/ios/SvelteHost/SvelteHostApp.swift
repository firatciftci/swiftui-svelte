import SvelteNative
import SvelteNativeCharts
import SwiftUI
import TipKit

@main
struct SvelteHostApp: App {
    private let runtime: SvelteRuntime

    init() {
        if ProcessInfo.processInfo.arguments.contains("-resetStorage") {
            SvelteRuntime.clearStorage(SvelteRuntime.storageName(for: Self.source))
            try? Tips.resetDatastore()
        }
        runtime = SvelteRuntime(
            source: Self.source, reloadsOnChange: Self.reloadsOnChange, modules: Self.modules, components: Self.components)
        if !Self.isNativeBench { runtime.start() }
    }

    private static let isNativeBench = ProcessInfo.processInfo.arguments.contains("-NativeBench")
    private static let modules = [CameraModule.module, DiagnosticsModule.module]
    private static let components = [MapElement.component] + SvelteCharts.components

    private static var source: URL {
        #if DEBUG
            if let address = ProcessInfo.processInfo.environment["SVELTE_SOURCE"], let url = URL(string: address) {
                return url
            }
        #endif
        #if targetEnvironment(simulator)
            return URL(filePath: #filePath).deletingLastPathComponent().appending(path: "Resources/app.js")
        #else
            return Bundle.main.bundleURL.appending(path: "app.js")
        #endif
    }

    private static var props: [String: JSONValue] {
        #if DEBUG
            let arguments = ProcessInfo.processInfo.arguments
            if let index = arguments.firstIndex(of: "-catalog"), arguments.indices.contains(index + 1) {
                return ["catalog": .string(arguments[index + 1])]
            }
        #endif
        return [:]
    }

    private static var reloadsOnChange: Bool {
        #if DEBUG
            true
        #else
            false
        #endif
    }

    var body: some Scene {
        WindowGroup {
            if Self.isNativeBench {
                NativeBench()
            } else {
                SvelteView(runtime: runtime, props: Self.props)
                    .colorSchemeScope(.window)
            }
        }
    }
}
