import SvelteNative
import SvelteNativeCharts
import SvelteNativeMaps
import SvelteNativeNotifications
import SwiftUI
import TipKit

@main
struct SvelteHostApp: App {
    private let runtimes: SceneRuntimes

    init() {
        FirstFrameMetrics.start()
        if ProcessInfo.processInfo.arguments.contains("-CountAllocations") { Allocations.install() }
        DiagnosticsModule.collectSynchronously()
        SvelteNotifications.install()
        if ProcessInfo.processInfo.arguments.contains("-resetStorage") {
            SvelteRuntime.clearStorage(SvelteRuntime.storageName(for: Self.source))
            try? Tips.resetDatastore()
        }
        runtimes = SceneRuntimes {
            SvelteRuntime(source: Self.source, modules: Self.modules, components: Self.components)
        }
        if !Self.isNativeBench, !Self.isSignalsTwin, !Self.isNativeKitBench, !Self.isSwiftUITwin { runtimes.prepare() }
    }

    private static let isNativeBench = ProcessInfo.processInfo.arguments.contains("-NativeBench")
    private static let isSignalsTwin = ProcessInfo.processInfo.arguments.contains("-SignalsTwin")
    private static let isNativeKitBench = ProcessInfo.processInfo.arguments.contains("-NativeKitBench")
    private static let isSwiftUITwin = ProcessInfo.processInfo.arguments.contains("-SwiftUITwin")
    private static let modules = [CameraModule.module, DiagnosticsModule.module, SvelteNotifications.module]
    private static let components = SvelteCharts.components + SvelteMaps.components

    private static let source = currentSource

    private static var currentSource: SvelteSource {
        #if DEBUG
            if let address = ProcessInfo.processInfo.environment["SVELTE_SOURCE"], let url = URL(string: address) {
                return .devServer(url)
            }
            #if targetEnvironment(simulator)
                return .devServer(URL(filePath: #filePath).deletingLastPathComponent().appending(path: "Resources/app.js"))
            #else
                return .devServer(Bundle.main.bundleURL.appending(path: "app.js"))
            #endif
        #else
            let bundle = Bundle.main.bundleURL.appending(path: "app.js")
            guard ProcessInfo.processInfo.arguments.contains("-NoSnapshot") else { return .bundle(bundle) }
            let link = FileManager.default.temporaryDirectory.appending(path: "app.js")
            try? FileManager.default.removeItem(at: link)
            try? FileManager.default.createSymbolicLink(at: link, withDestinationURL: bundle)
            return .bundle(link)
        #endif
    }

    private static var props: [String: JSONValue] {
        let arguments = ProcessInfo.processInfo.arguments
        if let index = arguments.firstIndex(of: "-catalog"), arguments.indices.contains(index + 1) {
            return ["catalog": .string(arguments[index + 1])]
        }
        return [:]
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if Self.isNativeBench {
                    NativeBench()
                } else if Self.isSignalsTwin {
                    SignalsTwin()
                } else if Self.isSwiftUITwin {
                    SwiftUITwin()
                } else if Self.isNativeKitBench {
                    NativeKitBench().ignoresSafeArea()
                } else {
                    SceneRoot(runtimes: runtimes, props: Self.props)
                }
            }
            .hitchReport(HitchCounter.isEnabled)
        }
    }
}

final class SceneRuntimes {
    private let make: () -> SvelteRuntime
    private var spare: SvelteRuntime?

    init(_ make: @escaping () -> SvelteRuntime) {
        self.make = make
    }

    func prepare() {
        let runtime = make()
        runtime.start()
        spare = runtime
    }

    func claim() -> SvelteRuntime {
        defer { spare = nil }
        return spare ?? make()
    }
}

private struct SceneRoot: View {
    let runtimes: SceneRuntimes
    let props: [String: JSONValue]
    @State private var slot = RuntimeSlot()

    var body: some View {
        SvelteView(runtime: slot.runtime(from: runtimes), props: props)
            .colorSchemeScope(.window)
            .foregroundStyle(.primary, Color("SecondaryText"))
    }
}

private final class RuntimeSlot {
    private var runtime: SvelteRuntime?

    func runtime(from runtimes: SceneRuntimes) -> SvelteRuntime {
        if let runtime { return runtime }
        let claimed = runtimes.claim()
        runtime = claimed
        return claimed
    }
}
