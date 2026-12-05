import SvelteNative
import SvelteNativeCharts
import SvelteNativeMaps
import SvelteNativeNotifications
import SwiftUI
import TipKit

@main
struct SvelteHostApp: App {
    private let session: HostSession

    init() {
        FirstFrameMetrics.start()
        if ProcessInfo.processInfo.arguments.contains("-CountAllocations") { Allocations.install() }
        DiagnosticsModule.collectSynchronously()
        SvelteNotifications.install()
        if ProcessInfo.processInfo.arguments.contains("-resetStorage") {
            SvelteRuntime.clearStorage(Self.storageName)
            try? Tips.resetDatastore()
        }
        session = HostSession(props: Self.props) {
            SvelteRuntime(source: Self.source, modules: Self.modules, components: Self.components)
        }
        if !Self.isNativeBench, !Self.isSignalsTwin, !Self.isNativeKitBench, !Self.isSwiftUITwin {
            session.prepare()
            HostControl.connect(to: session)
        }
    }

    static let storageName = SvelteRuntime.storageName(for: source)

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
                    SceneRoot(session: session)
                }
            }
            .hitchReport(HitchCounter.isEnabled)
        }
    }
}

private struct SceneRoot: View {
    let session: HostSession
    @State private var slot = RuntimeSlot()

    var body: some View {
        SvelteView(runtime: slot.runtime(from: session), props: session.props)
            .colorSchemeScope(.window)
            .foregroundStyle(.primary, Color("SecondaryText"))
            .id(session.generation)
    }
}

private final class RuntimeSlot {
    private var runtime: SvelteRuntime?
    private var generation = 0

    func runtime(from session: HostSession) -> SvelteRuntime {
        if let runtime, generation == session.generation { return runtime }
        let claimed = session.claim()
        runtime = claimed
        generation = session.generation
        return claimed
    }
}
