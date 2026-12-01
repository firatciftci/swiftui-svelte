import Foundation
import SwiftUI
import Testing

@testable import SvelteNative

nonisolated private struct Values: Sendable {
    let module: NativeModule
    let component: NativeComponent
    let action: SvelteAction
}

nonisolated private func values() -> Values {
    Values(
        module: NativeModule("probe") {
            Function("echo") { (text: String) in text }
            Event("tick", of: Int.self)
        },
        component: NativeComponent("probe", attributes: ["tint"], events: [Event("press")]) { _ in EmptyView() },
        action: SvelteAction("save") { (_: String) in }
    )
}

nonisolated struct IsolationTests {
    @Test func usesTheValueTypesOffTheMainActor() async {
        let values = values()
        let names = await Task.detached {
            [values.module.name, values.component.name, values.action.name]
        }.value
        #expect(names == ["probe", "probe", "save"])
        let options: Array<any Sendable> = [
            SvelteView.URLHandling.never, SvelteView.ColorSchemeScope.window, SvelteSource.devServer(),
            ScriptError.Kind.load, NativeModuleError(code: "busy", message: "Try again"), JSONValue.null,
        ]
        #expect(options.count == 6)
        #expect(SvelteView.ColorSchemeScope.window != .view)
        #expect(SvelteView.URLHandling.never != .automatic)
    }
}
