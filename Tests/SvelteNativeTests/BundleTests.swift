import Foundation
import Testing

@testable import SvelteNative

struct BundleTests {
    private func runtime() throws -> SvelteRuntime {
        let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
        return SvelteRuntime(source: .bundle(url))
    }

    private func greeting(_ text: String) -> String {
        "#fragment\n  <p>\n    #text \(quoted(text))\n  <button>\n    #text \"Save\""
    }

    @Test func mountsANamedComponentWithProps() throws {
        let runtime = try runtime()
        let id = runtime.mount("Greeting", props: #"{"name":"Ada","count":3}"#, actions: [:])
        runtime.settle()
        #expect(runtime.error == nil)
        #expect(dump(runtime.store.root(for: id)) == greeting("Ada: 3"))
    }

    @Test(.enabled(if: JavaScriptEngine.default == .hermes)) func runsTheBundleAsBytecodeOnHermes() throws {
        let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
        guard case let .bytecode(data) = try BundleLoader.load(url, engine: .hermes).get().program else {
            Issue.record("The Hermes runtime loaded the bundle's source instead of its bytecode.")
            return
        }
        #expect(data.isHermesBytecode)
        let runtime = SvelteRuntime(source: .bundle(url), engine: .hermes)
        let id = runtime.mount("Greeting", props: #"{"name":"Ada","count":3}"#, actions: [:])
        runtime.settle()
        #expect(runtime.error == nil)
        #expect(dump(runtime.store.root(for: id)) == greeting("Ada: 3"))
    }

    @Test func rendersNewPropsFromSwift() throws {
        let runtime = try runtime()
        let id = runtime.mount("Greeting", props: #"{"name":"Ada","count":3}"#, actions: [:])
        runtime.settle()
        runtime.update(id, props: #"{"name":"Grace","count":4}"#, actions: [:])
        #expect(dump(runtime.store.root(for: id)) == greeting("Grace: 4"))
        runtime.update(id, props: #"{"name":"Grace"}"#, actions: [:])
        #expect(dump(runtime.store.root(for: id)) == greeting("Grace: 0"))
    }

    @Test func callsSwiftActionsWithJSONPayloads() throws {
        let runtime = try runtime()
        var received: Array<JSONValue> = []
        let id = runtime.mount("Greeting", props: #"{"name":"Ada","count":3}"#, actions: ["onsave": { received.append($0) }])
        runtime.settle()
        let button = try #require(runtime.store.root(for: id)?.children.last)
        runtime.dispatch(button.id, "click")
        runtime.settle()
        struct Payload: Decodable, Equatable {
            let name: String
            let count: Int
            let at: String
        }
        #expect(received.count == 1)
        #expect(received.first == ["name": "Ada", "count": 3, "at": "1970-01-01T00:00:00.000Z"])
        #expect(try received.first?.decode(Payload.self) == Payload(name: "Ada", count: 3, at: "1970-01-01T00:00:00.000Z"))
    }

    @Test func runsSeveralMountsInOneContext() throws {
        let runtime = try runtime()
        let counter = runtime.mount("Counter", props: "{}", actions: [:])
        let greeting = runtime.mount("Greeting", props: #"{"name":"Lin"}"#, actions: [:])
        runtime.settle()
        #expect(runtime.store.root(for: counter)?.children.first?.name == "div")
        #expect(dump(runtime.store.root(for: greeting)) == self.greeting("Lin: 0"))
        runtime.unmount(greeting)
        runtime.settle()
        #expect(runtime.store.root(for: greeting) == nil)
        #expect(runtime.store.root(for: counter)?.children.first?.name == "div")
        #expect(runtime.store.nodeCount < 20)
    }

    @Test func sharesModuleStateAmongTheViewsOfOneRuntimeOnly() throws {
        let runtime = try runtime()
        let other = try self.runtime()
        let first = runtime.mount("Tally", props: "{}", actions: [:])
        let second = runtime.mount("Tally", props: "{}", actions: [:])
        let separate = other.mount("Tally", props: "{}", actions: [:])
        runtime.settle()
        other.settle()
        let button = try #require(runtime.store.root(for: first)?.children.first)
        runtime.dispatch(button.id, "click")
        runtime.settle()
        other.settle()
        let tally = "#fragment\n  <button>\n    #text \"Tally 1\""
        #expect(dump(runtime.store.root(for: first)) == tally)
        #expect(dump(runtime.store.root(for: second)) == tally)
        #expect(dump(other.store.root(for: separate)) == "#fragment\n  <button>\n    #text \"Tally 0\"")
    }

    @Test func loadsTheBundleOnceWhenStartedBeforeItsFirstView() throws {
        let runtime = try runtime()
        runtime.start()
        runtime.settle()
        #expect(runtime.loads == 1)
        let id = runtime.mount("Greeting", props: #"{"name":"Ada","count":3}"#, actions: [:])
        runtime.settle()
        #expect(runtime.loads == 1)
        #expect(runtime.error == nil)
        #expect(dump(runtime.store.root(for: id)) == greeting("Ada: 3"))
    }

    @Test func mountsAgainAfterAReload() throws {
        let runtime = try runtime()
        let id = runtime.mount("Greeting", props: #"{"name":"Ada"}"#, actions: [:])
        runtime.settle()
        runtime.update(id, props: #"{"name":"Grace"}"#, actions: [:])
        runtime.reload()
        runtime.settle()
        #expect(dump(runtime.store.root(for: id)) == greeting("Grace: 0"))
    }

    @Test func reportsAMissingComponent() throws {
        let runtime = try runtime()
        let id = runtime.mount("Missing", props: "{}", actions: [:])
        runtime.settle()
        #expect(runtime.store.root(for: id) == nil)
        #expect(runtime.error?.message.contains(#"No component named "Missing""#) == true)
    }

    @Test func encodesPropsAsJSON() {
        let props: [String: JSONValue] = [
            "name": "Ada",
            "count": 3,
            "on": true,
            "at": JSONValue(Date(timeIntervalSince1970: 0)),
            "url": JSONValue(URL(string: "https://svelte.dev/docs")!),
            "nested": ["list": [1, "two", .null]],
            "ratio": JSONValue(0.5),
        ]
        #expect(
            Props(props).json
                == #"{"at":"1970-01-01T00:00:00.000Z","count":3,"name":"Ada","nested":{"list":[1,"two",null]},"on":true,"ratio":0.5,"url":"https://svelte.dev/docs"}"#
        )
        #expect(Props(["count": JSONValue(Int64(7))]).json == #"{"count":7}"#)
    }
}
