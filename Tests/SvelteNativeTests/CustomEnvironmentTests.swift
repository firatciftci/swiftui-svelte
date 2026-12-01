import Observation
import SwiftUI
import Testing

@testable import SvelteNative

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

struct CustomEnvironmentTheme: Encodable, Equatable {
    var accent: String
    var compact: Bool
}

extension EnvironmentValues {
    @Entry var customEnvironmentTestTheme = CustomEnvironmentTheme(accent: "blue", compact: false)
    @Entry var customEnvironmentTestRegion = "us"
}

@MainActor @Observable private final class Model {
    var theme = CustomEnvironmentTheme(accent: "red", compact: true)
}

private struct Root: View {
    let model: Model
    let runtime: SvelteRuntime

    var body: some View {
        SvelteView(runtime: runtime)
            .svelteEnvironment(\.customEnvironmentTestTheme, as: "theme")
            .environment(\.customEnvironmentTestTheme, model.theme)
            .svelteEnvironment(\.customEnvironmentTestRegion, as: "region")
    }
}

@MainActor
@Suite(.serialized)
struct CustomEnvironmentTests {
    @Test func sendsCustomEnvironmentValuesAndTheirChanges() async throws {
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try "globalThis.__svelteMount = () => {};".write(to: url, atomically: true, encoding: .utf8)
        let runtime = SvelteRuntime(source: .bundle(url))
        let model = Model()
        let frame = CGRect(x: 0, y: 0, width: 320, height: 480)
        #if canImport(UIKit)
            let window = UIWindow(frame: frame)
            window.rootViewController = UIHostingController(rootView: Root(model: model, runtime: runtime))
            window.isHidden = false
            let layout = { window.layoutIfNeeded() }
            defer { window.isHidden = true }
        #else
            let host = NSHostingView(rootView: Root(model: model, runtime: runtime))
            host.frame = frame
            let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            let layout = { host.layoutSubtreeIfNeeded() }
            defer { window.close() }
        #endif
        let first: JSONValue = ["theme": ["accent": "red", "compact": true], "region": "us"]
        try await eventually {
            layout()
            return runtime.environment["custom"] == first
        }
        model.theme = CustomEnvironmentTheme(accent: "green", compact: false)
        let second: JSONValue = ["theme": ["accent": "green", "compact": false], "region": "us"]
        try await eventually {
            layout()
            return runtime.environment["custom"] == second
        }
    }
}
