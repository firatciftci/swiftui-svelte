import SwiftUI
import Testing

@testable import SvelteNative

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

@MainActor private final class Heights {
    var view: CGFloat = 0
    var scroll: CGFloat = 0
}

@MainActor
@Suite(.serialized)
struct SizingTests {
    private let script = """
        globalThis.__svelteEnvironment = (json) => {
          globalThis.reported = Object.assign(globalThis.reported ?? {}, JSON.parse(json));
        };
        globalThis.__svelteMount = (id) => {
          __nativeCommit(JSON.stringify([0, 1, \(NodeStore.protocolVersion), id, 7, "probe", 1, 1, 0, 2, 0, 0, 0]));
        };
        """

    @Test func growsToItsContentInAScrollViewAndReportsTheScrollViewAsTheViewport() async throws {
        let heights = Heights()
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try script.write(to: url, atomically: true, encoding: .utf8)
        let probe = NativeComponent("probe") { _ in Color.red.frame(height: 700) }
        let runtime = SvelteRuntime(source: .bundle(url), components: [probe])
        let root = ScrollView {
            SvelteView(runtime: runtime)
                .sizing(.content)
                .onGeometryChange(for: CGFloat.self, of: \.size.height) { heights.view = $0 }
        }
        .onGeometryChange(for: CGFloat.self, of: \.size.height) { heights.scroll = $0 }
        let frame = CGRect(x: 0, y: 0, width: 320, height: 480)
        #if canImport(UIKit)
            let window = UIWindow(frame: frame)
            window.rootViewController = UIHostingController(rootView: root)
            window.isHidden = false
            let layout = { window.layoutIfNeeded() }
        #else
            let host = NSHostingView(rootView: root)
            host.sizingOptions = []
            host.frame = frame
            let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            let layout = { host.layoutSubtreeIfNeeded() }
        #endif
        let viewport = {
            runtime.evaluate {
                $0.evaluateScript("globalThis.reported?.viewportHeight ?? JSON.parse(__nativeEnvironment()).viewportHeight")?.toDouble()
                    ?? -1
            } ?? -1
        }
        try await eventually {
            layout()
            return heights.view >= 699 && heights.scroll > 0 && abs(viewport() - heights.scroll) < 1
        }
        #expect(heights.view >= 699)
        #expect(abs(viewport() - heights.scroll) < 1, "viewport \(viewport()), scroll view \(heights.scroll)")
        #if canImport(UIKit)
            window.isHidden = true
        #else
            window.close()
        #endif
    }
}
