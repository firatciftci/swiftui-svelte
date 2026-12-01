import Foundation
import SwiftUI
import Testing

@testable import SvelteNative

nonisolated private func values() -> (Array<NativeModule>, Array<NativeComponent>, Array<SvelteAction>) {
    let module = NativeModule("probe") {
        Function("echo") { (text: String) in text }
        Event("tick", of: Int.self)
    }
    let component = NativeComponent("probe", attributes: ["tint"], events: [Event("press")]) { _ in EmptyView() }
    let action = SvelteAction("save") { (_: String) in }
    return ([module], [component], [action])
}

nonisolated struct IsolationTests {
    @Test func usesTheValueTypesOffTheMainActor() async {
        let (modules, components, actions) = values()
        let names = await Task.detached {
            modules.map(\.name) + components.map(\.name) + actions.map(\.name)
        }.value
        #expect(names == ["probe", "probe", "save"])
        let options: Array<any Sendable> = [
            SvelteView.URLHandling.never, SvelteView.ColorSchemeScope.window, SvelteView.PreviewSource.devServer(),
            ScriptError.Kind.load, NativeModuleError(code: "busy", message: "Try again"), JSONValue.null,
        ]
        #expect(options.count == 6)
        #expect(SvelteView.ColorSchemeScope.window != .view)
        #expect(SvelteView.URLHandling.never != .automatic)
    }
}
