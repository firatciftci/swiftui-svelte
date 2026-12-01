import SwiftUI
import Testing

@testable import SvelteNative

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

@MainActor private final class Seen {
    var runtimes: Array<SvelteRuntime> = []
}

private struct RuntimeProbe: View {
    let seen: Seen
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        Color.clear.frame(width: 10, height: 10)
            .onAppear { if !seen.runtimes.contains(where: { $0 === runtime }) { seen.runtimes.append(runtime) } }
    }
}

@MainActor
@Suite(.serialized)
struct SceneTests {
    @Test func givesEachSceneItsOwnRuntimeAndWindow() async throws {
        let seen = Seen()
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try """
        globalThis.__svelteMount = (id) => {
          __nativeCommit(JSON.stringify([0, 1, \(NodeStore.protocolVersion), id, 7, "probe", 1, 1, 0, 2, 0, 0, 0]));
        };
        """.write(to: url, atomically: true, encoding: .utf8)
        let probe = NativeComponent("probe") { _ in RuntimeProbe(seen: seen) }
        let frame = CGRect(x: 0, y: 0, width: 200, height: 200)
        #if canImport(UIKit)
            let windows = (0..<2).map { _ in
                let window = UIWindow(frame: frame)
                window.rootViewController = UIHostingController(rootView: SvelteView(source: .bundle(url), components: [probe]))
                window.isHidden = false
                return window
            }
            let layout = { for window in windows { window.layoutIfNeeded() } }
        #else
            let windows = (0..<2).map { _ in
                let host = NSHostingView(rootView: SvelteView(source: .bundle(url), components: [probe]))
                host.frame = frame
                let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
                window.isReleasedWhenClosed = false
                window.contentView = host
                window.orderBack(nil)
                return window
            }
            let layout = { for window in windows { window.contentView?.layoutSubtreeIfNeeded() } }
        #endif
        try await eventually {
            layout()
            return seen.runtimes.count == 2 && seen.runtimes.allSatisfy { $0.windows.presenting != nil }
        }
        let presenting = seen.runtimes.compactMap(\.windows.presenting)
        #expect(presenting.count == 2)
        #expect(presenting.allSatisfy { window in windows.contains { $0 === window } })
        #expect(presenting.first !== presenting.last)
        _ = seen.runtimes[0].evaluate { $0.evaluateScript("globalThis.scene = 'first'") != nil }
        #expect(seen.runtimes[1].evaluate { $0.evaluateScript("typeof globalThis.scene")?.toString() } == "undefined")
        for window in windows {
            #if canImport(UIKit)
                window.isHidden = true
            #else
                window.close()
            #endif
        }
    }
}
