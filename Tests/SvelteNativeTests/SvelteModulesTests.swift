import Foundation
import Testing

@testable import SvelteNative

struct SvelteModulesTests {
    private func texts(_ runtime: SvelteRuntime, _ id: Int) -> Array<String> {
        (runtime.store.root(for: id)?.children ?? []).map { child in
            child.children.compactMap(\.text).joined()
        }
    }

    private func mounted() throws -> (SvelteRuntime, Int) {
        let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        let id = runtime.mount("CoreModules", props: "{}", actions: [:])
        runtime.settle()
        #expect(runtime.error == nil)
        return (runtime, id)
    }

    @Test func runsStoresAttachmentsAndReactiveClasses() throws {
        let (runtime, id) = try mounted()
        let lines = texts(runtime, id)
        #expect(
            lines[2...8] == [
                "store 3 6", "global 0", "clicks 0", "action labeled", "keyed true", "wide true", "url https://svelte.dev/a?b=2",
            ])
    }

    @Test func settlesTweensAndSpringsOnAnimationFrames() async throws {
        let (runtime, id) = try mounted()
        #expect(texts(runtime, id)[0...1] == ["tween moving", "spring moving"])
        try await eventually {
            runtime.settle()
            return texts(runtime, id)[0...1] == ["tween settled", "spring settled"]
        }
        #expect(texts(runtime, id)[0...1] == ["tween settled", "spring settled"])
    }

    @Test func listensWithOnToTheGlobalObjectAndToNodes() throws {
        let (runtime, id) = try mounted()
        _ = runtime.evaluate { $0.evaluateScript("dispatchEvent(new Event('probe'))") != nil }
        let button = try #require(runtime.store.root(for: id)?.children.first { $0.name == "button" })
        runtime.dispatch(button.id, "click")
        runtime.settle()
        #expect(texts(runtime, id)[3...4] == ["global 1", "clicks 1"])
    }

    @Test func updatesACreateSubscriberValueWhileItsRead() async throws {
        let (runtime, id) = try mounted()
        try await eventually {
            runtime.settle()
            return texts(runtime, id)[9] == "ticks running"
        }
        #expect(texts(runtime, id)[9] == "ticks running")
    }
}
