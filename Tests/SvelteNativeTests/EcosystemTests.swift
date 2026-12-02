import Foundation
import Testing

@testable import SvelteNative

@MainActor
struct EcosystemTests {
    private func mounted(_ component: String, props: String = "{}") throws -> (SvelteRuntime, Node) {
        let url = try #require(Bundle.module.url(forResource: "ecosystem", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        let id = runtime.mount(component, props: props, actions: [:])
        runtime.settle()
        #expect(runtime.error == nil)
        return (runtime, try #require(runtime.store.root(for: id)))
    }

    private func nodes(in node: Node) -> Array<Node> {
        [node] + node.children.flatMap { nodes(in: $0) }
    }

    private func node(_ root: Node, _ testID: String) -> Node? {
        nodes(in: root).first { $0.attributes["testid"] == .string(testID) }
    }

    private func text(_ node: Node?) -> String {
        (node?.children ?? []).map(\.text).joined().trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func texts(_ node: Node?) -> Array<String> {
        (node?.children ?? []).map { text($0) }
    }

    @Test func rendersLucideAndPhosphorIconsAsSVG() throws {
        let (_, root) = try mounted("Icons")
        let icons = nodes(in: root).filter { $0.name == "svg" }
        #expect(icons.map { $0.children.map(\.name) } == [["path"], ["rect", "path"]])
        #expect(icons.first?.attributes["stroke"] == .string("red"))
    }

    @Test func validatesATanStackFormField() throws {
        let (runtime, root) = try mounted("Form")
        let field = try #require(node(root, "name"))
        runtime.dispatch(field.id, "input", .string("A"))
        runtime.settle()
        #expect(text(node(root, "errors")) == "Too short")
        runtime.dispatch(field.id, "input", .string("Ada"))
        runtime.settle()
        #expect(text(node(root, "errors")).isEmpty)
    }

    @Test func sortsATanStackTableOnATap() throws {
        let (runtime, root) = try mounted("Table")
        #expect(texts(node(root, "rows")) == ["Linus: 28", "Ada: 36"])
        let button = try #require(nodes(in: root).first { $0.name == "button" })
        runtime.dispatch(button.id, "click")
        runtime.settle()
        #expect(texts(node(root, "rows")) == ["Ada: 36", "Linus: 28"])
    }

    @Test func rendersMarkdownWithSvelteExmarkdown() throws {
        let (_, root) = try mounted("Markdown")
        #expect(root.children.map(\.name) == ["h1", "p", "ul"])
        #expect(text(root.children.first) == "Title")
    }

    @Test func sizesAnUnpicImage() throws {
        let (_, root) = try mounted("Picture")
        let image = nodes(in: root).first { $0.name == "img" }
        #expect(image?.attributes["src"] == .string("https://images.unsplash.com/photo-1?w=400&h=300&fit=min&auto=format"))
    }

    @Test func validatesWithAValibotSchema() throws {
        let (runtime, root) = try mounted("Validation")
        #expect(text(node(root, "issue")) == "Enter an email address")
        runtime.dispatch(try #require(node(root, "email")).id, "input", .string("ada@example.com"))
        runtime.settle()
        #expect(text(node(root, "issue")).isEmpty)
    }

    @Test func rendersWuchaleTranslations() async throws {
        let (runtime, root) = try mounted("Greeting", props: #"{"locale":"es","name":"Ada"}"#)
        try await eventually {
            runtime.settle()
            return text(node(root, "hello")) == "¡Hola, Ada!"
        }
        #expect(text(node(root, "save")) == "Guardar cambios")
    }

    @Test func runsAnUrqlQueryOverFetch() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let (runtime, root) = try mounted("Books", props: #"{"url":"http://127.0.0.1:\#(port)/graphql"}"#)
        try await eventually {
            runtime.settle()
            return texts(node(root, "books")) == ["Dune", "Emma"]
        }
    }

    @Test func streamsAnAISDKChatReply() async throws {
        let server = try TestServer()
        let port = try await server.start()
        defer { server.stop() }
        let (runtime, root) = try mounted("Chat", props: #"{"api":"http://127.0.0.1:\#(port)/chat"}"#)
        runtime.dispatch(try #require(node(root, "send")).id, "click")
        try await eventually {
            runtime.settle()
            return text(node(root, "status")) == "ready" && text(node(root, "assistant")) == "Hello there"
        }
        #expect(text(node(root, "user")) == "Hi")
    }
}
