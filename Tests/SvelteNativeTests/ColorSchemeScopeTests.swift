import SwiftUI
import Testing

@testable import SvelteNative

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

@MainActor private final class Schemes {
    var inside: ColorScheme?
    var beside: ColorScheme?
}

private struct SchemeProbe: View {
    let record: @MainActor (ColorScheme) -> Void
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        Color.clear.frame(width: 10, height: 10)
            .onAppear { record(scheme) }
            .onChange(of: scheme) { record($1) }
    }
}

@MainActor
@Suite(.serialized)
struct ColorSchemeScopeTests {
    private let script = """
        globalThis.__svelteMount = (id) => {
          __nativeCommit(JSON.stringify([0, 1, \(NodeStore.protocolVersion), id, 7, "probe", 1, 1, 0, 2, 0, 0, 0]));
          __nativeInvoke(1, "colorScheme", JSON.stringify({ value: "dark" }));
        };
        """

    private func show(_ scope: SvelteView.ColorSchemeScope?) async throws -> Schemes {
        let schemes = Schemes()
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try script.write(to: url, atomically: true, encoding: .utf8)
        let probe = NativeComponent("probe") { _ in SchemeProbe { schemes.inside = $0 } }
        let runtime = SvelteRuntime(source: .bundle(url), components: [probe])
        let svelte = scope.map { SvelteView(runtime: runtime).colorSchemeScope($0) } ?? SvelteView(runtime: runtime)
        let root = HStack {
            svelte
            SchemeProbe { schemes.beside = $0 }
        }
        let frame = CGRect(x: 0, y: 0, width: 320, height: 480)
        #if canImport(UIKit)
            let window = UIWindow(frame: frame)
            window.overrideUserInterfaceStyle = .light
            window.rootViewController = UIHostingController(rootView: root)
            window.isHidden = false
            let layout = { window.layoutIfNeeded() }
        #else
            let host = NSHostingView(rootView: root)
            host.sizingOptions = []
            host.frame = frame
            let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.appearance = NSAppearance(named: .aqua)
            window.contentView = host
            window.orderBack(nil)
            let layout = { host.layoutSubtreeIfNeeded() }
        #endif
        try await eventually {
            layout()
            return schemes.inside == .dark && runtime.appearance == .dark
        }
        for _ in 0..<5 {
            pumpRunLoop()
            layout()
            await Task.yield()
        }
        #if canImport(UIKit)
            window.isHidden = true
        #else
            window.close()
        #endif
        return schemes
    }

    @Test func keepsADarkViewFromRestylingItsSiblings() async throws {
        let schemes = try await show(nil)
        #expect(schemes.inside == .dark)
        #expect(schemes.beside == .light)
    }

    @Test func restylesTheWholeWindowWhenAsked() async throws {
        let schemes = try await show(.window)
        #expect(schemes.inside == .dark)
        #expect(schemes.beside == .dark)
    }
}
