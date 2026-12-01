import SwiftUI
import Testing

@testable import SvelteNative

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

@MainActor private final class Calls {
    var names: Array<String> = []
}

@MainActor
@Suite(.serialized)
struct RegistrationModifierTests {
    @Test func registersModulesAndComponentsFromTheViewsAboveASvelteView() async throws {
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try """
        globalThis.__svelteNativeReply = () => {};
        globalThis.__svelteMount = () => {
          __nativeCall(1, "outer", "ping", "[]", []);
          __nativeCall(2, "inner", "ping", "[]", []);
          __nativeCall(3, "own", "ping", "[]", []);
        };
        """.write(to: url, atomically: true, encoding: .utf8)
        let calls = Calls()
        func module(_ name: String) -> NativeModule {
            NativeModule(name) { Function("ping") { calls.names.append(name) } }
        }
        let root = VStack {
            SvelteView(source: .bundle(url), modules: [module("own")])
                .nativeModules([module("inner")])
        }
        .nativeModules([module("outer")])
        let frame = CGRect(x: 0, y: 0, width: 320, height: 480)
        #if canImport(UIKit)
            let window = UIWindow(frame: frame)
            window.rootViewController = UIHostingController(rootView: root)
            window.isHidden = false
            let layout = { window.layoutIfNeeded() }
            defer { window.isHidden = true }
        #else
            let host = NSHostingView(rootView: root)
            host.frame = frame
            let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            let layout = { host.layoutSubtreeIfNeeded() }
            defer { window.close() }
        #endif
        try await eventually {
            layout()
            return calls.names.count == 3
        }
        #expect(Set(calls.names) == ["outer", "inner", "own"])
    }

    @Test func rendersAComponentThatAViewAboveRegisters() async throws {
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try """
        globalThis.__svelteMount = (id) => {
          __nativeCommit(JSON.stringify([0, 1, \(NodeStore.protocolVersion), id, 7, "probe", 1, 1, 0, 2, 0, 0, 0]));
        };
        """.write(to: url, atomically: true, encoding: .utf8)
        let calls = Calls()
        let probe = NativeComponent("probe") { _ in Color.clear.frame(width: 10, height: 10).onAppear { calls.names.append("probe") } }
        let root = SvelteView(source: .bundle(url)).nativeComponents([probe])
        let frame = CGRect(x: 0, y: 0, width: 320, height: 480)
        #if canImport(UIKit)
            let window = UIWindow(frame: frame)
            window.rootViewController = UIHostingController(rootView: root)
            window.isHidden = false
            let layout = { window.layoutIfNeeded() }
            defer { window.isHidden = true }
        #else
            let host = NSHostingView(rootView: root)
            host.frame = frame
            let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            let layout = { host.layoutSubtreeIfNeeded() }
            defer { window.close() }
        #endif
        try await eventually {
            layout()
            return calls.names == ["probe"]
        }
    }
}
